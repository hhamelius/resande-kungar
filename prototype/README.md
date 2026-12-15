# prototype

Den ursprungliga kartprototypen (d3, en HTML-fil). Den ligger kvar som referens när frontenden byggs i Svelte och ska inte vidareutvecklas här. `index.html` behålls oförändrad och läser fortfarande svenska nycklar; `export_map_data.py` översätter databasens engelska tabeller till det formatet.

Kör lokalt:

    cd etl && python3 build_database.py
    cd ../prototype/karta && python3 export_map_data.py
    python3 -m http.server 8000   # öppna http://localhost:8000

Fristående offlinefil: `python3 build_standalone.py` i `prototype/karta/` skriver `resande_kungar.html`.
