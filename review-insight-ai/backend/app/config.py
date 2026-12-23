import os


class Settings:
    database_url = os.getenv("DATABASE_URL", "postgresql+psycopg2://ria:ria@localhost:5432/ria")
    secret = os.getenv("SECRET_KEY", "")
    cookie_secure = os.getenv("COOKIE_SECURE", "true").lower() != "false"
    session_hours = int(os.getenv("SESSION_HOURS", "12"))
    llm_key = os.getenv("LLM_API_KEY", "")
    llm_model = os.getenv("LLM_MODEL", "claude-sonnet-5-6")
    llm_url = os.getenv("LLM_URL", "https://api.anthropic.com/v1/messages")
    static_dir = os.getenv("STATIC_DIR", "")
    max_bytes = 15 * 1024 * 1024
    max_rows = 20_000


settings = Settings()
if len(settings.secret) < 32:
    raise RuntimeError("SECRET_KEY 환경 변수를 32자 이상으로 설정하세요. 예: openssl rand -hex 32")
