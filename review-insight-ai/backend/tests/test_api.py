import io
import json

import pandas as pd
from fastapi.testclient import TestClient

from app.main import app

CSV = "제품명,작성일,별점,내용,작성자,구분\n크림,2026-12-01 21:10,5,촉촉하고 순해요,kim,자사\n크림,2026-12-01,5,촉촉하고 순해요,kim,자사\n크림,2026-12-02,1,펌프가 고장났어요 010-1234-5678,lee,자사\n크림,언젠가,5,좋아요,a,자사\n크림,2026-12-02,9,좋아요,a,자사\n세럼,2026.12.03,3,,b,경쟁사\n"
MAP = {"product": "제품명", "date": "작성일", "rating": "별점", "content": "내용", "author": "작성자", "kind": "구분"}


def up(c, kind, name, raw, m):
    return c.post(f"/api/uploads/{kind}", files={"file": (name, raw)}, data={"mapping": json.dumps(m), "own": "true"})


def test_requires_login():
    c = TestClient(app)
    for path in ("/api/workspace", "/api/team", "/api/connectors"):
        assert c.get(path).status_code == 401
    assert c.post("/api/products", json={"name": "a", "brand": "b"}).status_code == 401


def test_upload_dedupe_mask_and_errors(make):
    c = make("a@a.com", "A사")
    r = up(c, "reviews", "r.csv", CSV.encode("cp949"), MAP).json()
    assert (r["added"], r["dup"], r["error_count"], r["masked"]) == (2, 1, 3, 1)
    assert up(c, "reviews", "r.csv", CSV.encode(), MAP).json()["added"] == 0
    w = c.get("/api/workspace").json()
    assert len(w["reviews"]) == 2 and len(w["products"]) == 1
    text = json.dumps(w, ensure_ascii=False)
    assert "010-1234" not in text and "lee" not in text and "[전화번호]" in text
    neg = next(x for x in w["reviews"] if x["rating"] == 1)
    assert neg["a"]["l"] == "neg" and "용기 불량" in neg["a"]["cl"][0]["k"]


def test_xlsx_and_traffic(make):
    c = make("a@a.com", "A사")
    b = io.BytesIO()
    pd.DataFrame({"제품명": ["크림", "크림"], "날짜": pd.to_datetime(["2026-12-01", "2026-12-02"]), "조회수": [100, 5], "구매건수": [3, 9]}).to_excel(b, index=False)
    r = up(c, "traffic", "t.xlsx", b.getvalue(), {"product": "제품명", "date": "날짜", "views": "조회수", "orders": "구매건수"}).json()
    assert (r["added"], r["error_count"]) == (1, 1)
    assert c.get("/api/workspace").json()["traffic"][0][1:] == ["2026-12-01", None, 100, 3]


def test_bad_files(make):
    c = make("a@a.com", "A사")
    assert up(c, "reviews", "x.exe", b"MZ", MAP).status_code == 400
    assert up(c, "reviews", "x.xlsx", b"not a zip", MAP).status_code == 400
    assert up(c, "reviews", "x.csv", b"a,b\n1,2", MAP).status_code == 400
    assert up(c, "reviews", "x.csv", b"", MAP).status_code == 400


def test_company_isolation(make):
    a, b = make("a@a.com", "A사"), make("b@b.com", "B사")
    up(a, "reviews", "r.csv", CSV.encode(), MAP)
    w = a.get("/api/workspace").json()
    pid, rid = w["products"][0]["id"], w["reviews"][0]["id"]
    assert b.get("/api/workspace").json() == {"products": [], "reviews": [], "traffic": [], "insights": {}}
    assert b.put(f"/api/products/{pid}", json={"name": "탈취", "brand": "b"}).status_code == 404
    assert b.delete(f"/api/products/{pid}").status_code == 404
    b.post("/api/reviews/delete", json={"ids": [rid]})
    b.post("/api/reviews/labels", json={"labels": {rid: "neg"}})
    assert b.delete(f"/api/team/{a.get('/api/auth/me').json()['id']}").status_code == 404
    after = a.get("/api/workspace").json()
    assert sorted(after["reviews"], key=lambda r: r["id"]) == sorted(w["reviews"], key=lambda r: r["id"])


def test_member_is_read_only(make):
    a = make("a@a.com", "A사")
    assert a.post("/api/team", json={"name": "일반", "email": "m@a.com", "password": "password-1234", "role": "member"}).status_code == 201
    m = make("m@a.com")
    assert m.get("/api/workspace").status_code == 200
    assert m.post("/api/products", json={"name": "a", "brand": "b"}).status_code == 403
    assert up(m, "reviews", "r.csv", CSV.encode(), MAP).status_code == 403
    assert m.get("/api/team").status_code == 403
    mid = next(x["id"] for x in a.get("/api/team").json() if x["role"] == "member")
    a.delete(f"/api/team/{mid}")
    assert m.get("/api/workspace").status_code == 401


def test_product_crud(make):
    c = make("a@a.com", "A사")
    pid = c.post("/api/products", json={"name": "크림", "brand": "우리", "price": 1000, "url": "https://a.com"}).json()["id"]
    assert c.post("/api/products", json={"name": "크 림", "brand": "우리"}).status_code == 409
    assert c.post("/api/products", json={"name": "x", "brand": "y", "url": "javascript:alert(1)"}).status_code == 422
    assert c.put(f"/api/products/{pid}", json={"name": "크림2", "brand": "우리"}).status_code == 200
    up(c, "reviews", "r.csv", CSV.replace("크림,", "크림2,").encode(), MAP)
    assert c.delete(f"/api/products/{pid}").status_code == 204
    assert c.get("/api/workspace").json()["reviews"] == []


def test_ingest_api(make):
    c = make("a@a.com", "A사")
    k = c.post("/api/ingest-key", json={}).json()["key"]
    body = {"source": "ERP", "reviews": [{"product": "크림", "content": "좋아요", "date": "2026-12-01", "rating": 5}]}
    x = TestClient(app)
    assert x.post("/api/ingest/reviews", json=body).status_code == 401
    assert x.post("/api/ingest/reviews", json=body, headers={"Authorization": "Bearer " + k}).json()["added"] == 1
    assert c.get("/api/workspace").json()["reviews"][0]["source"] == "ERP"


def test_login_limits_and_ai_off(make):
    c = make("a@a.com", "A사")
    codes = [TestClient(app).post("/api/auth/login", json={"email": "a@a.com", "password": "wrong"}).status_code for _ in range(11)]
    assert codes[0] == 401 and codes[-1] == 429
    assert c.post("/api/ai/generate", json={"prompt": "x" * 20}).status_code == 503
