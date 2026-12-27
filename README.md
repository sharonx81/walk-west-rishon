# לטייל בראשון מערב · Walk West Rishon

**Current version / גרסה נוכחית: 1.0**

[English](#english) · [עברית](#hebrew) · [Changelog / יומן שינויים](#changelog)

![Neot Shikma in the app](img/neot-shikma.jpg)

<a id="english"></a>
## English

A 3D walk through the neighbourhoods of western Rishon LeZion, in the browser, on a phone or a computer. The opening screen lists 13 neighbourhoods. **Neot Shikma** is open; the others are marked "Coming soon".

- Fly over the neighbourhood, or go down as a street cat, dog, hooded crow, fruit bat, cockroach, human or drone.
- Time of day, four kinds of weather, a map, photo mode, sound and 12 discoveries to find.
- Hebrew and English. Touch, keyboard and mouse, or gamepad.

**What is exact and what is estimated:** building and street positions come from OpenStreetMap. For most buildings the number of floors, colours, windows and balconies are estimates, and so are most trees and cars.

### Run it

There is no build step. From the project folder:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

### Folders

| Folder | Content |
|---|---|
| `index.html`, `style.css`, `js/` | The app |
| `data/` | Map data for the app |
| `img/` | Pictures |
| `vendor/` | three.js |
| `tools/` | Scripts that download and build the map data, and a screenshot test |

### Credits

Map data © OpenStreetMap contributors ([ODbL](https://www.openstreetmap.org/copyright)), via Overture Maps. three.js (MIT). Fonts: Assistant and Suez One (OFL).

<a id="hebrew"></a>
<div dir="rtl">

## עברית

טיול בתלת־ממד בשכונות מערב ראשון לציון, בדפדפן, בטלפון או במחשב. במסך הפתיחה מופיעות 13 שכונות. **נאות שקמה** פתוחה, וכל השאר מסומנות "יופיע בקרוב".

- אפשר לטוס מעל השכונה, או לרדת לרחוב בתור חתול רחוב, כלב, עורב אפור, עטלף פירות, ג׳וק, בן אדם או רחפן.
- שעה ביום, ארבעה מצבי מזג אוויר, מפה, מצב צילום, צלילים ו־12 תגליות למצוא.
- עברית ואנגלית. מגע, מקלדת ועכבר, או שלט.

**מה מדויק ומה משוער:** מיקום המבנים והרחובות מגיע מ־OpenStreetMap. ברוב המבנים מספר הקומות, הצבעים, החלונות והמרפסות הם הערכה, וכך גם רוב העצים והמכוניות.

### הרצה

אין צורך בבנייה. מריצים מתיקיית הפרויקט את הפקודה `python3 -m http.server 8000`, ופותחים את `http://localhost:8000`.

### קרדיטים

נתוני מפה: תורמי OpenStreetMap ‏(ODbL), דרך Overture Maps. ‏three.js ‏(MIT). גופנים: Assistant ו־Suez One ‏(OFL).

</div>

<a id="changelog"></a>
## Changelog · יומן שינויים

### 1.0 · 2026-12-27

[Code of this version · הקוד של הגרסה](https://github.com/sharonx81/-/tree/version-1.0)

**English**
- First version: opening screen with 13 neighbourhoods; Neot Shikma open in 3D.
- Eight ways to explore: street cat, dog, hooded crow, fruit bat, cockroach, human, drone and from above.
- Time of day, weather, map, photo mode, sound, picture quality levels and 12 discoveries.
- Hebrew and English.
- Aerial view of the park and stadium as the Neot Shikma button picture.

<div dir="rtl">

**עברית**
- גרסה ראשונה: מסך פתיחה עם 13 שכונות, ונאות שקמה פתוחה בתלת־ממד.
- שמונה דרכים לטייל: חתול רחוב, כלב, עורב אפור, עטלף פירות, ג׳וק, בן אדם, רחפן ומבט מלמעלה.
- שעה ביום, מזג אוויר, מפה, מצב צילום, צלילים, רמות איכות תמונה ו־12 תגליות.
- עברית ואנגלית.
- מבט מהאוויר על הפארק והאצטדיון כתמונת הכפתור של נאות שקמה.

</div>
