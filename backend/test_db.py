from sqlalchemy import text

from app.core.database import engine


def test_database_connection():
    try:
        with engine.connect() as connection:
            result = connection.execute(
                text("SELECT version(), PostGIS_Full_Version()")
            )

            row = result.fetchone()

            print("Database connection successful!")
            print("PostgreSQL:", row[0])
            print("PostGIS:", row[1])

    except Exception as error:
        print("Database connection failed!")
        print(error)

    finally:
        engine.dispose()


if __name__ == "__main__":
    test_database_connection()