# Image for loading data: fetches SDHK from the GitHub release, builds the SQLite database from
# the curated CSV files and copies it to Postgres. Runs once and exits. Built from the etl directory:
#   docker build -t resande-kungar-etl etl
# The base image exists for both amd64 (the server) and arm64 (Apple Silicon).
FROM python:3.13-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl unzip bzip2 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /etl
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# The scripts write the raw data and the SQLite file next to themselves
RUN useradd --create-home etl && chown -R etl /etl
USER etl

# The target is given with DATABASE_URL. load_postgres.py refuses to empty any database other than
# the local default unless it is given --yes; that is left to whoever runs the image (compose.yaml)
CMD ["sh", "-c", "./fetch_sdhk.sh && python3 build_database.py && python3 load_postgres.py"]
