# Finora

Polska aplikacja do symulacji historycznych, procentu składanego i niezależności finansowej. Statyczna SPA z nawigacją po fragmencie URL, przeznaczona do niekomercyjnego użytku edukacyjnego.

## Uruchomienie

Użyj Node.js 24 i npm. Skrypt pobierania danych korzysta też z programu curl.

```sh
npm ci
npm run dev
```

| Komenda                                                     | Zakres                                                                                   |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `npm run check`                                             | ESLint, Prettier, TypeScript, Vitest, kontrola danych i produkcyjny build                |
| `npm run lint`, `npm run format:check`, `npm run typecheck` | Poszczególne kontrole                                                                    |
| `npm run format`                                            | Formatowanie kodu                                                                        |
| `npm test`                                                  | Testy jednostkowe i integracyjne                                                         |
| `npx playwright install chromium`, `npm run test:e2e`       | Testy produkcyjnej wersji w podkatalogu. Na Linuksie można korzystać z /usr/bin/chromium |
| `npm run validate-data`                                     | Sprawdzenie katalogu i wszystkich wymienionych serii                                     |
| `npm run update-data`                                       | Pobranie archiwów, porównanie pełnego zakresu i zapis zmian                              |
| `npm run build`, `npm run preview`                          | Kompilacja do dist oraz lokalny podgląd                                                  |

## Publikacja

W ustawieniach Pages repozytorium wybierz źródło **GitHub Actions**. Push na main uruchamia deploy.yml. Akcja configure-pages dostarcza ścieżkę bazową dla Vite. Ręczna kompilacja dla podkatalogu jest możliwa przez `BASE_PATH=/Finance-simulator-onepage/ npm run build`. Publikowany jest wyłącznie dist. Pull request uruchamia ci.yml bez publikacji. Nie umieszczaj prywatnych danych w repozytorium, szczególnie w public.

Opcjonalny update-market-data.yml działa o 05.35 UTC i na żądanie. Można go wyłączyć w Actions. Po walidacji i zmianie danych tworzy commit na main, następnie wywołuje deploy.yml z jego SHA. Nie zależy od wtórnego wyzwolenia push przez GITHUB_TOKEN. Wymaga zezwolenia na zapis do main przez GitHub Actions. Błąd źródła kończy proces kodem błędu bez publikacji. Podczas lokalnej aktualizacji udane serie mogą się zmienić, a uszkodzona zachowuje ostatni prawidłowy plik.

## Źródła i ograniczenia

- BTC-USD oraz ETH-USD pochodzą z [Coin Metrics, Inc.](https://github.com/coinmetrics/data), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Dozwolony jest użytek niekomercyjny z podaniem źródła. Wybrano datę i dzienną cenę referencyjną PriceUSD, pominięto puste i zerowe wpisy i zmieniono CSV na JSON. Jest to wycena referencyjna, niezwiązana z zamknięciem konkretnej giełdy.
- EURPLN i USDPLN korzystają z [kursów referencyjnych Europejskiego Banku Centralnego](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml) zgodnie z [zasadami EBC](https://www.ecb.europa.eu/services/disclaimer/html/index.en.html). USDPLN obliczono jako liczbę PLN za EUR podzieloną przez liczbę USD za EUR. Kursy nie obejmują spreadu banku.
- Data aktualizacji oznacza dzień zapisania serii. Ostatnie dostępne notowanie może być znacznie wcześniejsze. Aktualizator nie uzupełnia luk sztucznymi cenami. Zakresy podaje public/data/assets.json.
- Dla dziennych poziomów indeksów, VWCE.DE, GC=F, AAPL, MSFT i NVDA nie potwierdzono uprawnień do publicznej redystrybucji historii. Można zaimportować własne dane.

### ETF-y i złoto

W Historii przycisk **Porównaj ETF-y** ustawia IVV, QQQ, ACWI i GLD na pięć lat do ostatniego wspólnego końca kwartału. Wybierz **Zmień aktywo** lub **Dodaj aktywo**, by utworzyć własne zestawienie do czterech instrumentów. Każda seria pokazuje osobną inwestycję z tym samym planem wpłat.

| Symbol   | Ekspozycja                                                  |
| -------- | ----------------------------------------------------------- |
| IVV      | iShares Core S&P 500                                        |
| QQQ      | Invesco QQQ, Nasdaq-100                                     |
| ACWI     | iShares MSCI ACWI, rynki rozwinięte i wschodzące            |
| IOO      | iShares Global 100, sto dużych spółek międzynarodowych      |
| URTH     | iShares MSCI World, rynki rozwinięte                        |
| IEMG     | iShares Core MSCI Emerging Markets, rynki wschodzące        |
| IWM      | iShares Russell 2000, małe spółki amerykańskie              |
| TLT, SHY | Obligacje skarbowe USA, odpowiednio ponad 20 lat i 1–3 lata |
| GDX      | VanEck Gold Miners, spółki wydobywające złoto               |
| GLD      | SPDR Gold Shares, złoto fizyczne                            |

Dla dziesięciu ETF-ów akcyjnych i obligacyjnych korzystamy z [raportów SEC Form N-PORT](https://www.sec.gov/data-research/sec-markets-data/form-n-port-data-sets). Pole `monthlyReturnPct` przechowuje opublikowaną miesięczną stopę całkowitego zwrotu w USD. Seria `MONTHLY_TOTAL_RETURN` ma w polu `close` indeks o początkowej wartości 100, przemnażany przez `1 + monthlyReturnPct / 100`. Wyniki uwzględniają reinwestycję dywidend i dokładność zaokrągleń raportów. Aplikacja pomija liczbę jednostek i cenę zakupu, ponieważ indeks nie zawiera giełdowych cen jednostki.

Dla GLD seria `QUARTERLY_NAV` podaje kwartalne wyceny netto jednej jednostki w USD z [SEC Companyfacts dla SPDR Gold Trust](https://data.sec.gov/api/xbrl/companyfacts/CIK0001222333.json), pole `NetAssetValuePerShare`. We wszystkich tych seriach datą jest kalendarzowy koniec okresu. Wpłaty są inwestowane przy następnej dostępnej wycenie w wybranym zakresie. Między wycenami wykres utrzymuje poprzednią wartość, więc może pomijać krótkie spadki. Raporty są publikowane z opóźnieniem.

`npm run update-data` sprawdza GLD oraz katalog kwartalnych archiwów SEC. Po publikacji nowego archiwum pobiera wymagane tabele z każdego kwartału od IV kw. 2019, uwzględnia najnowsze korekty i sprawdza ciągłość. `npm run update-data -- --sec` wymusza ponowne przeliczenie serii SEC, także przy korektach w istniejących archiwach.

## Import

W Historii wybierz **Zmień parametry → Importuj notowania JSON**. Na komputerze import jest dostępny w lewym panelu. Limit pliku wynosi 25 MB i 100 000 sesji. Poniżej przykład techniczny z umownymi cenami.

```json
{
  "symbol": "TEST",
  "name": "Seria testowa",
  "currency": "PLN",
  "source": "Przykład formatu",
  "lastUpdated": "2024-01-03",
  "prices": [
    { "date": "2024-01-02", "close": 100 },
    { "date": "2024-01-03", "close": 52, "dividend": 1, "split": 2 }
  ]
}
```

Waluta PLN, USD lub EUR. Symbol musi być unikalny. Wiersze mają być uporządkowane według dat rosnąco, bez duplikatów. Opcjonalne pola liczbowe to open, high, low, adjustedClose, dividend, volume i split. Pole split zawiera liczbę nowych jednostek za jedną starą. Pole dividend dotyczy jednej jednostki po splicie. Nie dodawaj ponownie splitów do przeliczonych już cen close. Przy włączonej reinwestycji kompletne adjustedClose oznacza serię uwzględniającą wszystkie zdarzenia. W przeciwnym razie używane są close i jawne zdarzenia. Bez reinwestycji dywidendy pozostają w gotówce w walucie portfela. W przypadku braku jawnych dywidend w trybie bez reinwestycji aplikacja nie odtwarza ich ze skorygowanych cen.

Aby dodać **publiczną** serię, zapisz plik w public/data w katalogu odpowiedniej klasy, np. stocks/AAPL.json, i uzupełnij manifest według innych wpisów. Typy to STOCK, CRYPTO, ETF, INDEX, CURRENCY oraz COMMODITY. Nazwa pliku jest względna wobec public/data. Ustaw startDate i endDate na daty skrajnych wierszy. Sprawdź wynik przez `npm run validate-data`. Komenda `npm run update-data -- ścieżka/do/korekty.json` scala publiczną poprawkę w formacie serii o pasującym symbolu, źródle i walucie. Zachowuje pominięte pola, w tym informacje o splitach i dywidendach. Do anulowania zdarzenia podaj odpowiednio split równy 1 lub dividend równy 0.

## Interpretacja obliczeń

- Historia porównuje osobne inwestycje przy tych samych założeniach. DCA zaczyna od kapitału początkowego. Kolejne wpłaty liczone są od pierwotnej daty. Zlecenia przesuwają się do najbliższej następnej sesji w zakresie. Nie kumulujemy regularnych wpłat sprzed początku dostępnych danych. W porównaniu zakup jednorazowy wykorzystuje sumę faktycznie realizowanych zleceń dla danego aktywa. Kurs waluty pochodzi z bieżącej lub ostatniej wcześniejszej sesji.
- Wycena jest przed podatkiem, po potrąceniu procentowej prowizji z zakupów za wpłacane środki. Podatek jest uproszczonym rozliczeniem dodatniego zysku przy końcowej sprzedaży. Dopuszczone są jednostki ułamkowe. ROI to zysk względem sumy wpłat. CAGR, wyniki lat kalendarzowych i obsunięcia bazują na iloczynie stóp jednostkowych bez wpływu dopłat. XIRR uwzględnia rzeczywiste daty i rok 365-dniowy. Brak wyznaczalnego wyniku oznaczono kreską.
- Kapitał stosuje nominalną stopę roczną dzieloną przez 12. Przy kapitalizacji rocznej odsetki narastają proporcjonalnie do zainwestowanego czasu i dołączają do salda w grudniu każdego roku symulacji. Dyskontowanie wpłat uwzględnia początek lub koniec miesiąca. Kwoty realne są przed podatkiem. Pierwszy milion dotyczy nominalnego salda.
- FIRE zakłada regularne wpłaty oraz wypłaty na koniec miesiąca w dzisiejszych cenach. Stopa realna wynosi (1 + stopa nominalna) / (1 + inflacja) − 1. Cel to roczne wydatki podzielone przez SWR. Poszukiwanie celu kończy się w wieku 120 lat. Bieżący wiek przyjmowany jest w pełnych latach. Model pomija zmienność stóp, kolejność zwrotów i szczegóły podatkowe. Nie daje gwarancji osiągnięcia celu.

## Prywatność i offline

Silniki w src/engines są czystymi funkcjami. Pracownik w batch.worker.ts uruchamia duże porównania w tle. Wykresy korzystają z redukcji punktów zachowującej ekstrema przedziałów. Obliczenia wykorzystują pełne dane.

Preferencje i zapisane symulacje trafiają do localStorage pod kluczem finora.v1. Importowane notowania pozostają w pamięci karty. Po odświeżeniu trzeba ponownie wczytać je z urządzenia. Eksport scenariuszy zawiera parametry finansowe i podsumowania, więc przechowuj go prywatnie. Usunięcie danych przeglądarki usuwa lokalne zapisy. Inne aplikacje działające na tym samym origin mogą mieć dostęp do localStorage.

PWA wymaga HTTPS lub localhost. Po pierwszej instalacji Service Workera dostępne są wszystkie moduły i pobrane publiczne serie. Aplikacja używa Cache Storage bez IndexedDB, a pliki JSON pobiera tylko z własnej domeny. Odświeżanie notowań i sprawdzanie aktualizacji są dostępne w ustawieniach. Font Inter jest hostowany lokalnie na licencji SIL OFL.
