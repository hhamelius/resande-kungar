# prototype

Den ursprungliga kartprototypen (d3, en HTML-fil). Den ligger kvar som referens när frontenden byggs i Svelte och ska inte vidareutvecklas här.

Kör lokalt:

    cd etl && python3 bygg_databas.py && cp karta_data.json ../prototype/karta/
    cd ../prototype/karta && python3 -m http.server 8000   # öppna http://localhost:8000

Fristående offlinefil: `python3 bygg_fristaende.py` i `prototype/karta/` skriver `resande_kungar.html`.
