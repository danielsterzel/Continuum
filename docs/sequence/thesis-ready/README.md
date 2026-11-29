# Diagramy sekwencji do pracy inżynierskiej

Skrócone wersje diagramów przygotowane do wstawienia na stronę A4. Każdy diagram
jest dostępny jako:

- PDF — najlepszy do Worda/LibreOffice i druku,
- SVG — wektorowy, najlepszy do LaTeX-a lub dalszej edycji,
- PNG — szybki podgląd i format zapasowy,
- MMD — edytowalne źródło Mermaid.

Diagramy zachowują logikę pierwotnych przepływów, ale grupują szczegóły
implementacyjne w role `Dane lokalne` i `Serwer`. Dzięki temu tekst pozostaje
czytelny po dopasowaniu grafiki do szerokości strony.

## Pliki

1. `01a-dodanie-i-push-pliku` — zapis lokalny oraz PUSH metadanych i pliku.
2. `01b-uzgodnienie-stanu` — pobranie stanu po opróżnieniu kolejki.
3. `02a-rejestracja-i-pobranie-stanu` — logowanie, rejestracja urządzenia i
   PULL stanu.
4. `02b-pobranie-brakujacych-plikow` — pobranie brakujących plików i ikon.
5. `03a-brak-polaczenia` — przerwanie cyklu przy braku połączenia.
6. `03b-blad-pliku-i-ponowienie` — błąd wysyłania pliku i kolejna próba.

## Sugerowane podpisy

- Diagram sekwencji dodawania i wysyłania pliku.
- Diagram sekwencji uzgadniania stanu po wysłaniu zmian.
- Diagram sekwencji synchronizacji danych na drugim urządzeniu.
- Diagram sekwencji pobierania brakujących plików na drugie urządzenie.
- Diagram sekwencji obsługi braku połączenia.
- Diagram sekwencji obsługi błędu pliku i ponowienia synchronizacji.
