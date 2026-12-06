import pytest
import asyncpg
import os
from .settings import RefMBSettings


@pytest.fixture(scope="session")
async def ref_mb_db():
    if not os.environ.get("MB_LOCAL_ENABLED") == "true":
        pytest.skip("MB_LOCAL_ENABLED is not set to true, skipping real DB test")

    settings = RefMBSettings.from_env()

    try:
        conn = await asyncpg.connect(
            user=settings.user,
            password=settings.get_password(),
            database=settings.database,
            host=settings.host,
            port=settings.port
        )
    except Exception as e:
        pytest.skip(f"Could not connect to ref_mb db: {e}")

    try:
        ddl_path = os.path.join(os.path.dirname(__file__), "ddl", "create_tables.sql")
        with open(ddl_path, "r") as f:
            ddl = f.read()
        await conn.execute(ddl)

        await conn.execute("SET search_path TO ref_mb;")

        await conn.execute("""
            INSERT INTO recording (id, gid, name, artist_credit, length)
            VALUES ('1', '00000000-0000-0000-0000-000000000001', 'Test Recording', '1', '200000');

            INSERT INTO recording (id, gid, name, artist_credit, length)
            VALUES ('2', '00000000-0000-0000-0000-000000000002', 'Duplicate Recording', '1', '200000');
        """)

        await conn.execute("""
            INSERT INTO isrc (id, recording, isrc) VALUES ('1', '1', 'USABC1234567');
            INSERT INTO isrc (id, recording, isrc) VALUES ('2', '2', 'USABC1234567');
        """)

        await conn.execute("""
            INSERT INTO canonical_recording_redirect (recording_mbid, canonical_recording_mbid)
            VALUES ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001');
        """)

        await conn.execute("""
            INSERT INTO artist (id, gid, name, sort_name)
            VALUES ('1', '00000000-0000-0000-0000-111111111111', 'アーティスト', 'アーティスト');
        """)

        await conn.execute("""
            INSERT INTO artist_credit (id, name) VALUES ('1', 'Main Artist feat. Guest');
        """)

        await conn.execute("""
            INSERT INTO track (id, gid, recording, name)
            VALUES ('1', '00000000-0000-0000-0000-222222222222', '1', 'Test Recording (Remix)');
        """)

        yield conn

    finally:
        await conn.execute("DROP SCHEMA IF EXISTS ref_mb CASCADE;")
        await conn.close()

        await conn.execute("""
            INSERT INTO canonical_musicbrainz_data (
                id, artist_credit_id, artist_mbids, artist_credit_name,
                release_mbid, release_name, recording_mbid, recording_name,
                combined_lookup, score
            ) VALUES (
                '1', '1', '00000000-0000-0000-0000-111111111111', 'Test Artist',
                '00000000-0000-0000-0000-000000000003', 'Test Release', '00000000-0000-0000-0000-000000000001', 'Test Recording',
                'Test Artist Test Recording', '100'
            );
        """)
