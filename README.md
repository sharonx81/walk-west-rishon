# לטייל בראשון מערב · Walk West Rishon

**Current version / גרסה נוכחית: 1.4**

[English](#english) · [עברית](#hebrew) · [Changelog / יומן שינויים](#changelog)

![Neot Shikma in the app](img/neot-shikma.jpg)

> This is not an official app of the Municipality of Rishon LeZion.
>
> אפליקציה זו אינה אפליקציה רשמית של עיריית ראשון לציון.

<a id="english"></a>
## English

A 3D walk through the neighbourhoods of western Rishon LeZion, in the browser, on a phone or a computer. The opening screen lists 13 neighbourhoods. **Neot Shikma** is open; the others are marked "Coming soon".

- Fly over the neighbourhood, or go down as a street cat, dog, hooded crow, fruit bat, cockroach, human or drone.
- Time of day, four kinds of weather, a map, photo mode, sound and 12 discoveries to find.
- Hebrew and English. Touch, keyboard and mouse, or gamepad.

**What is exact and what is estimated:** building and street positions come from OpenStreetMap. For most buildings the number of floors, colours, windows and balconies are estimates, and so are the cars and most trees. About 2,000 trees use measured positions and heights.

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
| `data/` | Map data and characters |
| `tex/` | Surfaces and leaves |
| `img/` | Pictures |
| `vendor/` | three.js |
| `tools/` | Scripts that download and build the map data, trees and characters, and a screenshot test |

### Credits

Map data © OpenStreetMap contributors ([ODbL](https://www.openstreetmap.org/copyright)), via Overture Maps. Tree heights: Meta and World Resources Institute canopy height map. Surfaces and leaves: [Poly Haven](https://polyhaven.com) (CC0). Human body: [MakeHuman](http://www.makehumancommunity.org) (CC0). City emblem: Municipality of Rishon LeZion. three.js (MIT). Fonts: Assistant and Suez One (OFL).

<a id="hebrew"></a>
<div dir="rtl">

## עברית

טיול בתלת־ממד בשכונות מערב ראשון לציון, בדפדפן, בטלפון או במחשב. במסך הפתיחה מופיעות 13 שכונות. **נאות שקמה** פתוחה, וכל השאר מסומנות "יופיע בקרוב".

- אפשר לטוס מעל השכונה, או לרדת לרחוב בתור חתול רחוב, כלב, עורב אפור, עטלף פירות, ג׳וק, בן אדם או רחפן.
- שעה ביום, ארבעה מצבי מזג אוויר, מפה, מצב צילום, צלילים ו־12 תגליות למצוא.
- עברית ואנגלית. מגע, מקלדת ועכבר, או שלט.

**מה מדויק ומה משוער:** מיקום המבנים והרחובות מגיע מ־OpenStreetMap. ברוב המבנים מספר הקומות, הצבעים, החלונות והמרפסות הם הערכה, וכך גם המכוניות ורוב העצים. לכ־2,000 עצים המיקום והגובה נמדדו.

### הרצה

אין צורך בבנייה. מריצים מתיקיית הפרויקט את הפקודה `python3 -m http.server 8000`, ופותחים את `http://localhost:8000`.

### קרדיטים

נתוני מפה: תורמי OpenStreetMap ‏(ODbL), דרך Overture Maps. גובה עצים: מפת גובה הצמרות של Meta ו־World Resources Institute. חומרים ועלים: Poly Haven ‏(CC0). גוף האדם: MakeHuman ‏(CC0). סמל העיר: עיריית ראשון לציון. ‏three.js ‏(MIT). גופנים: Assistant ו־Suez One ‏(OFL).

</div>

<a id="changelog"></a>
## Changelog · יומן שינויים

### 1.4 · 2026-12-27

[Code of this version · הקוד של הגרסה](https://github.com/sharonx81/walk-west-rishon/tree/version-1.4)

**English**
- Residents' car parks between the buildings, with asphalt, painted bays and cars, where there used to be lawns. OpenStreetMap has no area for these car parks, so they are worked out from the service roads: an estimate.
- Lighter drawing of distant cars, so there is less to draw.
- Blue opening screen background.

<div dir="rtl">

**עברית**
- חניות דיירים בין הבניינים, עם אספלט, סימון ומכוניות, במקום שבו היו מדשאות. ב־OpenStreetMap אין שטח מסומן לחניות האלה, ולכן הן הוסקו מכבישי הגישה: זו הערכה.
- ציור פשוט יותר של מכוניות רחוקות, כדי להקל על המכשיר.
- רקע כחול במסך הפתיחה.

</div>

### 1.3 · 2026-12-27

[Code of this version · הקוד של הגרסה](https://github.com/sharonx81/walk-west-rishon/tree/version-1.3)

**English**
- A note at the top of the opening screen, next to the emblem: this is not an official app of the Municipality of Rishon LeZion.
- Red opening screen background.

<div dir="rtl">

**עברית**
- הבהרה בראש מסך הפתיחה, ליד הסמל: אפליקציה זו אינה אפליקציה רשמית של עיריית ראשון לציון.
- רקע אדום במסך הפתיחה.

</div>

### 1.2 · 2026-12-27

[Code of this version · הקוד של הגרסה](https://github.com/sharonx81/walk-west-rishon/tree/version-1.2)

**English**
- The Rishon LeZion city emblem at the top of the opening screen.
- Purple opening screen background. Each version gets its own colour, so versions are easy to tell apart.

<div dir="rtl">

**עברית**
- סמל העיר ראשון לציון בראש מסך הפתיחה.
- רקע סגול במסך הפתיחה. לכל גרסה יהיה צבע משלה, כדי שיהיה קל להבדיל ביניהן.

</div>

### 1.1 · 2026-12-27

[Code of this version · הקוד של הגרסה](https://github.com/sharonx81/walk-west-rishon/tree/version-1.1)

**English**
- New graphics: walls, roads, paving and grass from photographed surfaces, windows with depth and rooms behind them, balconies with plants and laundry, new sky and light.
- New trees with photographed leaves. About 2,000 stand where real trees were measured.
- New people, cars and pigeons.
- Cat and dog have fur, new movement and a choice of coats (5 for the cat, 3 for the dog).
- New actions. Cat: groom, stretch, sleep, knock over, purr, hiss, scratch, yawn. Dog: sit, lie down, sleep, play, leave a message, ask nicely, shake off.
- A "More" button with all actions on a phone, and a key for each action on a computer.
- A street sign with the place name when you jump somewhere, key hints on a computer, animal vision when looking through their eyes, and sharing from the phone.
- Fuller credits and the version number in the app.

<div dir="rtl">

**עברית**
- גרפיקה חדשה: קירות, כבישים, מדרכות ודשא מצילומים של חומרים אמיתיים, חלונות עם עומק וחדרים מאחוריהם, מרפסות עם עציצים וכביסה, שמיים ותאורה חדשים.
- עצים חדשים עם עלים מצולמים. כ־2,000 מהם עומדים במקום שבו נמדדו עצים אמיתיים.
- אנשים, מכוניות ויונים חדשים.
- לחתול ולכלב יש פרווה, תנועה חדשה ובחירת צבע (5 לחתול, 3 לכלב).
- פעולות חדשות. חתול: להתרחץ, להתמתח, לישון, להפיל, לגרגר, לנשוף, להתגרד, לפהק. כלב: לשבת, לשכב, לישון, לשחק, להשאיר הודעה, לבקש יפה, להתנער.
- כפתור "עוד" עם כל הפעולות בטלפון, ומקש לכל פעולה במחשב.
- שלט רחוב עם שם המקום כשקופצים למקום אחר, רמזי מקשים במחשב, ראייה של כל חיה כשמסתכלים דרך העיניים שלה, ושיתוף מהטלפון.
- קרדיטים מלאים יותר ומספר הגרסה בתוך האפליקציה.

</div>

### 1.0 · 2026-12-27

[Code of this version · הקוד של הגרסה](https://github.com/sharonx81/walk-west-rishon/tree/version-1.0)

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
