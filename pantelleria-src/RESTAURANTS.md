# Eating in Pantelleria town

The first pass covers all 15 food markers in the town map. They represent the map as recorded and may include old names, relocated businesses or duplicates. Bars tagged separately are outside this pass. Street positions follow the simulated walls and walkable pavement. All lettering, storefronts, furniture and rooms are original low-poly interpretations. The signs use the map names, and the colours, elevations, layouts and views through the windows are approximate.

## Visual references

- [La Risacca](https://restaurantguru.it/La-Risacca-Pantelleria) keeps the existing glass dining terrace above the warehouse. Its open end faces the street. The model predates this pass.
- [Il Cappero](https://restaurantguru.com/Il-Cappero-Pantelleria) has an open kitchen, red counter and steel hood. Other venues called Il Cappero on Vulcano were excluded.
- [Trattoria Il Gabbiano](https://pantelleriaexperience.it/it/cibo-item/il_gabbiano-10) uses the [Gabbiano Azzurro dining room](https://www.tripadvisor.ch/Restaurant_Review-g194847-d7060490-Reviews-Il_gabbiano_azzurro-Pantelleria_Islands_of_Sicily_Sicily.html) as a likely match. The model picks up the vault, dark chairs and blue and white table settings. The name match needs local confirmation.
- [Strit Fud](https://restaurantguru.com/Strit-Fud-Pantelleria) borrows the terrace’s pale canopy, curtains, timber tables, mixed blue chairs and string lights.
- [Donne Fugate](https://www.tripadvisor.it/Restaurant_Review-g194847-d779009-Reviews-Donne_fugate-Pantelleria_Islands_of_Sicily_Sicily.html) uses round tables, pale chairs and blue and white checks from terrace photographs.

## Rooms with limited evidence

- [Franco Castiglione](https://www.tripadvisor.it/Restaurant_Review-g23389846-d2250310-Reviews-Ristorante_Pizzeria_Franco_Castiglione-Pantelleria_Town_Pantelleria_Islands_of_.html) and Pizzeria D'Asporto have imagined pizza ovens. The [island directory](https://www.visitpantelleriaisland.it/organizza-viaggio/dove-mangiare-pantelleria) gives address context for Piazzetta Messina. The takeaway marker lacks a distinctive business name.
- [Trattoria del Porto di Castiglione Brigida](https://restaurantguru.it/Castiglione-Brigida-Pantelleria) and [Trattoria da Bice](https://es.restaurantguru.com/Trattoria-da-Bice-Pantelleria) keep separate harbour locations. [Trattoria del Porto Da Bice](https://www.tripadvisor.it/Restaurant_Review-g23389846-d3470440-Reviews-Trattoria_del_Porto_Da_Bice-Pantelleria_Town_Pantelleria_Islands_of_Sicily_Sici.html) suggests overlapping names.
- [Pippo il buongustaio and Da Pippo il Buongustaio](https://restaurantguru.it/Pippo-il-Buongustaio-Pantelleria) share a deli concept. The two entrances preserve the two pins without assuming both shops currently operate.
- [Blu Bar](https://restaurantguru.it/Blu-Bar-Pantelleria), [Aquamarina on Via Catania](https://www.italiamappe.it/stradario/pantelleria/via-catania/) and [Ristorante Dammuso](https://www.sluurpy.it/album/8578921) have invented bar, marine and vaulted dining spaces respectively. No reliable room layout was available.
- [Birrificio La Panteska](https://pantelleriaexperience.it/it/cibo-item/la_panteska-43) has an imagined taproom with copper tanks. The [brewery shop](https://lapanteska.it/categoria-prodotto/birra/) documents the beers. Visitor facilities remain unverified.

## Adding a venue

Add a door in the dining module of map.src.html using the map name and a stable save ID. Coordinates are on the wall in island metres. The heading points indoors in radians from east. Check the three-metre approach and pavement height in the viewer. The building number lets procedural façades reserve the storefront. Test both the door and the direct entrance in the guide, update tests/restaurants.mjs and regenerate the public viewer using assemble.py.
