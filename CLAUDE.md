# Retro Arcade — istruzioni per Claude

Qui costruiamo **videogiochi originali in stile anni '70, '80 e '90**, insieme all'utente.
L'utente porta idee, gusto e prove di gioco; Claude porta codice, grafica a pixel, suoni e proposte.
Si parla **in italiano**, con parole semplici: niente gergo tecnico se non serve.

## Struttura

```
Retro Arcade/
├── index.html            Sala giochi: menu con tutti i giochi (elenco GIOCHI dentro il file)
├── motore/retro.js       Motore ORIGINALE. Le migliorie al motore si fanno qui.
├── _modello/index.html   Modello di partenza: motore incorporato + gioco d'esempio
└── giochi/<nome>/index.html   Un gioco = un solo file HTML autosufficiente
```

- **Un gioco = un file.** Il motore è incollato dentro ogni gioco tra i commenti
  `MOTORE RETRO.JS` e `FINE MOTORE`. Così il gioco si apre con un doppio clic,
  funziona nell'anteprima, senza internet, e si può condividere come file unico.
- **Niente dipendenze, niente rete:** HTML + JavaScript puro, nessun font o immagine esterni.
  Non c'è Python né Node su questa macchina: non servono e non vanno installati.
- Nomi delle cartelle: minuscolo con trattini (`invasori-dal-lago`).

## Come si crea un gioco nuovo

1. **Scheda del gioco** (prima di scrivere codice). Fai all'utente al massimo 3–4 domande
   brevi, con proposte già pronte tra cui scegliere, poi riassumi così:
   - Nome · Epoca ('70 / '80 / '90) · Genere
   - Obiettivo in una frase · Comandi · Come si perde · Cosa rende speciale il gioco
   - 4–6 colori principali della palette dell'epoca
2. **Prototipo giocabile subito:** copia `_modello/index.html` in `giochi/<nome>/index.html`,
   tieni intatto il blocco del motore, sostituisci solo le scene sotto `FINE MOTORE`.
   Meglio un gioco piccolo e divertente oggi che uno grande domani.
3. **Aggiungi il gioco** all'elenco `GIOCHI` in `index.html` (titolo, era, icona emoji, colore, descrizione).
4. **Provalo** nel browser (vedi "Prima di consegnare"), poi di' all'utente in 2–3 righe
   cosa c'è e come provarlo, e proponi 2–3 idee concrete per il giro successivo.
5. **Giri di rifinitura:** un cambiamento alla volta, guidato da cosa l'utente ha provato.

## Il motore (`Retro`)

Ogni scena è un oggetto `{ entra(dati), aggiorna(dt), disegna(R), pausabile }`;
si cambia con `R.vaiA('nome', dati)`. La logica gira a 60 passi fissi al secondo.

| Cosa | Funzioni |
|---|---|
| Avvio | `Retro.avvia({ titolo, era, ritorno: '../../index.html', comandi, scene, scenaIniziale })` |
| Schermo | `R.L`, `R.A` (larghezza/altezza in pixel), `R.C` (palette), `R.tempo` (frame) |
| Disegno | `pulisci(c)`, `rett(x,y,w,h,c)`, `cornice(...)`, `pixel`, `linea`, `cerchio(x,y,r,c,vuoto)`, `poligono([[x,y],...],c,vuoto)`, `R.ctx` (tela, per casi speciali) |
| Testo | `testo(s,x,y,c,{scala, allinea:'centro', ombra})`, `larghezzaTesto(s,scala)` — font 3×5 maiuscolo |
| Interfaccia | `riquadro(x,y,w,h,{fondo,bordo})`, `menu(['GIOCA','ESCI'])` → `.aggiorna()` / `.disegna(x,y)` |
| Sprite | `creaSprite(['.11.','1221'], {1:'giallo',2:'rosso'})`, `sprite(spr,x,y,{scala,specchia,capovolgi,angolo})` — `angolo` ruota a pixel in 32 scatti |
| Input | `tieni('SINISTRA')`, `premuto('A')`, `conferma()` — tasti: SU GIU SINISTRA DESTRA A B START PAUSA |
| Suoni | `suono('blip'|'scelta'|'moneta'|'salto'|'sparo'|'colpito'|'esplosione'|'potenziamento'|'via'|'fine'|'motore'|'scudo')` |
| Musica | `musica({bpm, loop, tracce:[{note:'C5 E5 G5:2 -', onda:'square', vol}]})`, `fermaMusica()` |
| Effetti | `esplodi(x,y,{colori,quante,velocita})`, `trema(forza,durata)`, `lampeggia(frame)` |
| Utilità | `caso`, `casoIntero`, `scegli`, `limita`, `distanza`, `tocca(a,b)` (rettangoli x,y,w,h) |
| Record | `record()`, `salvaRecord(punti)` → true se è un nuovo record |

Tastiera: frecce/WASD, Z/Spazio = A, X = B, Invio = START, P/Esc = PAUSA. Funziona anche il gamepad.
Tasti di sistema già gestiti dal motore: **M** audio, **C** effetto TV, **F** schermo intero.

**Modificare il motore:** si modifica solo `motore/retro.js` (l'originale), poi lo si ricopia con
`.\motore\aggiorna-motore.ps1` (solo il modello), `... -File giochi\<nome>\index.html`
(un gioco) o `... -Tutti` (tutti, solo se l'utente è d'accordo: può cambiare giochi già finiti).
Mai modificare a mano il blocco del motore dentro un gioco.
Gli sprite si possono creare con `creaSprite` anche prima di `Retro.avvia`. Se manca qualcosa di
utile a più giochi (es. mappe a tessere, comandi touch), aggiungilo al motore, non al singolo gioco.

## Le tre epoche

| | Anni '70 | Anni '80 | Anni '90 |
|---|---|---|---|
| Risoluzione | 160×120 | 256×224 | 320×224 |
| Palette | 6 colori: fosforo verde/ambra su nero | 16 colori vivaci | 24 colori, sfumature |
| Grafica | forme semplici, linee, blocchi; bagliore fosforo | sprite 8×8 / 16×16, sfondi a tinte piatte | sprite più grandi, parallasse, ombre |
| Suono | bip e rumore | onda quadra + basso triangolo | melodie più ricche, più tracce |
| Spirito | un'idea pura, punteggio infinito | livelli, vite, personaggi buffi | storie brevi, potenziamenti, boss |

Usa **solo i colori della palette dell'epoca** (nomi in `R.C`, es. `'giallo'`, `'magenta'`, `'fosforo'`).

## Regole di stile (interfacce semplici, colori che divertono)

- Ogni gioco ha: **schermata titolo** (nome grande, PREMI INVIO lampeggiante, record),
  **gioco**, **pausa** (`pausabile: true`), **fine partita** con menu RIGIOCA / TITOLO.
- Si gioca con **massimo 2 tasti azione** più le frecce. I comandi sono scritti sotto lo schermo (`comandi`).
- Testi **in italiano, maiuscolo**, corti; titoli con `scala` 3–4 e `ombra` colorata.
- Contrasto alto: sfondi scuri (`nero`, `notte`), personaggi in colori vivi e diversi tra loro.
- **Ogni azione ha una risposta:** suono + particelle o tremore. Il giocatore deve sentire che il gioco "risponde".
- Difficoltà che sale piano piano; i primi 30 secondi devono essere facili e divertenti.
- Coordinate sempre su pixel interi; niente sfumature o anti-aliasing.

## Originalità

Ci si ispira a generi e meccaniche (sparatutto, piattaforme, labirinti, rompicapo…),
ma **non si ricreano giochi esistenti**: niente nomi, personaggi, livelli, musiche o aspetto
di titoli reali, anche se rinominati. Se l'utente chiede "come <gioco famoso>", proponi una
variante originale con il suo genere e una idea nuova.

## Prima di consegnare

- Apri il gioco nel browser integrato (file locale) e controlla: titolo → gioco → pausa →
  fine partita → rigioca; console senza errori.
- L'anteprima integrata non ha `localStorage`: il record lì non si salva, nel browser vero sì.
- Il gioco compare nella Sala giochi e il link ◀ SALA GIOCHI funziona.
- Per condividere un gioco come pagina web (artifact) basta pubblicare il suo singolo `index.html`.
