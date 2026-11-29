from pathlib import Path
from openai import AsyncClient
import asyncio
from sentence_transformers import SentenceTransformer
from sklearn.neighbors import NearestNeighbors
from pathlib import Path
from app.core.settings import settings


EXAMPLES_PATH = Path("data")
ICL_PROMPT_FILENAME = "model_icl_prompt"

icl_prompt = Path("data/model_icl_prompt").read_text(encoding="utf-8").strip()

def fetch_files(root_path = EXAMPLES_PATH):

    cases = []
    cases_filenames = []

    for file in root_path.iterdir():

        if not file.is_file():
            continue

        if file.name == ICL_PROMPT_FILENAME:
            continue

        cases_filenames.append(file.name)
        cases.append(file.read_text(encoding="utf-8"))

    return cases, cases_filenames

async def iclcr_inference(case_input: str):

    cases, cases_filenames = fetch_files()

    knn = NearestNeighbors(n_neighbors=3,
                           metric="cosine")
    model = SentenceTransformer(
        "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    )

    embeddings = model.encode(cases)

    knn.fit(embeddings)

    test_embedding = model.encode([case_input])

    distances, indices = knn.kneighbors(test_embedding)

    print(f"\ndistances: {distances},\nindices: {indices}")
    selected_cases = [cases[i] for i in indices[0]]

    print(f"\nSelected Cases: {cases_filenames}")

    model_input = "\n\n".join(selected_cases) + "\n\n" + case_input

    print(f"\nMODEL INPUT : {model_input}")

    async with AsyncClient(
        api_key=settings.open_ai_key
    ) as client:

        response = await client.responses.create(
            instructions=icl_prompt,
            model=settings.open_ai_model,

            input=model_input
        )
        print(f"\nRESPONSE: {response.output_text}")

if __name__ == "__main__":
    asyncio.run(iclcr_inference("""
        base:
        - Note content: "Spotkanie z Markiem w środę o 16:00 na platformie Microsoft Teams.
            Muszę przygotować prezentację odnośnie feature'a Synchronized LLM answers
            oraz spis tego, co dana osoba w zespole przygotowała."
        - Note title: "Spotkanie z Markiem + przygotowanie"
        - createdAt: poniedziałek, 15:32
        - updatedAt: poniedziałek, 15:32
        - timestamp: 2:32 na wideo
        - mediaId: 1
        - noteId: 1
        
        - deletedAt: None
        - version: 2
        
        change A:
        Note update resolution:
        - Note content: "Spotkanie z Markiem w środę o 16:00 na platformie Microsoft Teams. Muszę przygotować
        prezentację odnośnie feature'a Synchronized LLM answers oraz
        spis tego co dana osoba w zespole przygotowała. No i jeszcze musze to ogarnac przed spotkaniem
        z Darkiem w środę o 15:00"
        - Note title: Spotkanie z Markiem + przygotowanie
        - createdAt: poniedziałek godzina 15:32
        - updatedAt: poniedziałek godzina 15:32
        - timestamp: 2:32 na wideo
        - mediaId: 1
        - id zmiany: zmiana1
        - deletedAt: None
        - version: 2
        
        change B:
        Note update resolution:
        - Note content: "Spotkanie z Markiem nie w środę ale w czwartek o 13:00 na google meet.
        Dodatkowo okazało się że nie potrzeba prezentacji ale potrzeba natomiast dokończyć logikę
        wysyłania odpowiedzi w naszym feature. No i tak samo ten spis."
        - Note title: Spotkanie z Markiem + przygotowanie
        - createdAt: poniedziałek godzina 15:32
        - updatedAt: wtorek godzina 9:21
        - timestamp: 2:32 na wideo
        - mediaId: 1
        - id zmiany: zmiana1
        - deletedAt: None
        - version: 3

    """))