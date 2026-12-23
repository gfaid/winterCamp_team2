"""웹(JS)과 서버(Python) 분석 엔진이 같은 결과를 내는지 확인한다."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from app import nlp

WEB = Path(__file__).resolve().parents[2] / "frontend"


@pytest.mark.skipif(not shutil.which("node") or not (WEB / "node_modules/esbuild").exists(), reason="frontend에서 npm install 필요")
def test_parity():
    rows = json.loads(subprocess.run(["node", "scripts/parity.mjs"], cwd=WEB, capture_output=True, check=True).stdout)
    assert len(rows) > 1000
    for content, rating, analysis, masked in rows:
        assert nlp.analyze(content, rating) == analysis, content
        assert nlp.mask_pii(content) == masked
