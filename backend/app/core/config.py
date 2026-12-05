from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = 'BazaarRadar API'
    DATABASE_URL: str = 'postgresql://user:password@localhost:5432/bazaarradar'
    SECRET_KEY: str = 'change-me-in-production'

settings = Settings()
