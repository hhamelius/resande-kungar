# api

API-kontraktet i OpenAPI 3.1: `openapi.yaml`. Det är gränsen mellan backend och frontend. Backenden implementerar det, och frontenden genererar sina TypeScript-typer från det. Ändringar i kontraktet görs i en egen PR, och sedan anpassar sig båda sidor.

## Översikt

Alla anrop är läsande och ligger under `/api/v1`.

| Anrop | Innehåll |
|---|---|
| `GET /dynasties` | Ätter |
| `GET /rulers`, `GET /rulers/{rulerId}` | Regenter och andra makthavare |
| `GET /rulers/{rulerId}/itinerary?from=&to=` | En regents brev i resordning, med ort. Underlaget för kartans resväg |
| `GET /charters?rulerId=&placeId=&from=&to=&precision=&limit=&offset=` | Brev med filter och sidindelning |
| `GET /charters/{charterId}` | Ett brev |
| `GET /places?needsReview=`, `GET /places/{placeId}` | Orter |

## Principer

- Grundprincipen gäller även här. Datum är intervall med precision, och API:t lämnar aldrig ut någon mittpunkt. Ordningen i resvägen räknas fram efter intervallens mittpunkter men sparas inte. Platser har ortstyp, lägesprecision, identifiering och osäkerhetsradie, och koordinaten är en visningspunkt.
- Värden som saknas i källorna är `null`, aldrig gissade.
- JSON-namnen är camelCase och kodvärdena är engelska, desamma som i databasen. Fritext från källorna lämnas ut som den står.
- Fel returneras som Problem Details (RFC 9457).

## Kontroll

    pip install openapi-spec-validator
    python3 -m openapi_spec_validator api/openapi.yaml
