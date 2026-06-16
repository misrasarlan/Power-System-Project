"""
main.py
=======

Alternatif uvicorn entrypoint. `python main.py` ile de backend ayağa kalkar.
(api_server.py içindeki app'i reload destekli olarak çalıştırır.)
"""

import uvicorn

if __name__ == "__main__":
    uvicorn.run("api_server:app", host="0.0.0.0", port=8000, reload=True)
