# Multiplayer-suunnitelma

Tavoite: kaksi pelaajaa voi pelata samaa tasoa samaan aikaan. Molemmilla on oma hiiri, oma ruutu ja oma kamera. Pelaajat näkevät toisensa liikkumassa samassa tasossa. Kissat ja hirviöt jahtaavat molempia.

## Roolit

```text
GitHub Pages
= pelin nettisivu
= lataa index.html, style.css ja game.js
= näyttää pelin pelaajan selaimessa
```

```text
Firebase
= pelaajan nimi
= tallennus
= kauppa
= tulostaulu
= kirjautuminen anonyymisti
```

```text
Peliserveri
= kahden pelaajan live-peli
= huoneet
= pelaajien paikat
= kissat ja hirviöt
= osumat ja voitot
```

GitHub Pages ei voi toimia peliserverinä, koska se näyttää vain staattisia tiedostoja. Se ei voi pitää kahden pelaajan yhteistä pelitilaa muistissa.

## Mitä tarvitaan

1. **Pelihuoneet**

   Pelaaja voi luoda huoneen. Toinen pelaaja voi liittyä koodilla, esimerkiksi:

   ```text
   KISSA7
   ```

2. **WebSocket-yhteys**

   Selain pitää auki nopean yhteyden peliserveriin.

   ```text
   pelaaja 1 selain ┐
                    ├─ peliserveri
   pelaaja 2 selain ┘
   ```

3. **Serveri päättää pelin totuuden**

   Pelaajan selain lähettää vain komentoja:

   ```text
   hyppään
   osoitan tähän
   haluan liikkua tähän suuntaan
   ```

   Serveri päättää:

   ```text
   missä pelaajat ovat
   missä kissat ovat
   missä hirviöt ovat
   jäikö joku kiinni
   voittiko joku tason
   ```

4. **Oma kamera kummallekin**

   Molemmat pelaajat ovat samassa tasossa, mutta kumpikin näkee oman näkymänsä. Toinen pelaaja piirretään mukaan ruudulle, jos hän on näkyvällä alueella.

5. **Kissat ja hirviöt jahtaavat molempia**

   Vihollinen voi valita kohteen esimerkiksi näin:

   ```text
   jahtaa lähintä pelaajaa
   jos pelaaja piiloutuu, vaihda toiseen
   jos molemmat ovat kaukana, palaa kotiin
   ```

6. **Firebase jää tallennuksiin**

   Kun taso voitetaan, serveri voi sanoa selaimelle:

   ```text
   saat 1 juuston
   taso meni läpi
   ```

   Sitten tallennus menee Firebaseen kuten nyt.

## Hyvä tekniikka

Hyvä vaihtoehto:

```text
Node.js + Colyseus
```

Colyseus on valmis kirjasto multiplayer-peleihin. Se auttaa huoneiden, pelaajien ja WebSocket-viestien kanssa.

Peliserverin voi julkaista esimerkiksi:

```text
Cloud Run
Render
Fly.io
Railway
```

## Rakennetaan vaiheittain

### Vaihe 1: pelihuone

- Luo huone.
- Liity huoneeseen koodilla.
- Näytä kaksi pelaajaa samassa tasossa.
- Ei vielä kissoja serverillä.

Toteutus nyt: vaihe 1 käyttää Firestorea kevyenä prototyyppinä. Se riittää huonekoodiin ja toisen pelaajan näyttämiseen, mutta ei ole lopullinen nopea peliserveri.

### Vaihe 2: pelaajien liike serverille

- Pelaaja lähettää inputin serverille.
- Serveri laskee pelaajien paikat.
- Selain piirtää molemmat pelaajat.

### Vaihe 3: kissat ja hirviöt serverille

- Serveri liikuttaa kissat.
- Serveri liikuttaa hirviöt.
- Serveri päättää, kuka jäi kiinni.

### Vaihe 4: voitto ja palkinnot

- Serveri päättää, milloin taso on voitettu.
- Pelaajat saavat juustot.
- Firebase tallentaa tuloksen.

### Vaihe 5: parempi pelituntuma

- Pehmennetään toisen pelaajan liikettä.
- Korjataan viiveen aiheuttamat nykäykset.
- Tehdään yhteyskatkoille hyvä käytös.

## Mikä muuttuu nykyisessä pelissä

Nykyinen peli laskee kaiken selaimessa. Multiplayerissä osa logiikasta pitäisi siirtää serverille:

```text
pelaajan liike
kissat
hirviöt
kiinni jääminen
voitto
```

Selain silti piirtää pelin, äänet, kaupan ja käyttöliittymän.

## Tärkeä päätös

Ensimmäinen multiplayer-versio kannattaa pitää pienenä:

```text
2 pelaajaa
1 huone
1 taso
toinen pelaaja näkyy ruudulla
ei vielä täydellistä anti-cheatia
```

Kun se toimii, voidaan lisätä loput tasot ja viholliset.
