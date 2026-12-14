# Artwork provenance

The first twelve painted raster assets below were generated on 26 October 2026 with
OpenAI's built-in image generation tool, then converted for the browser build.
They depict fictional people and places. No image generation runs while you play.
The jazz-bar archive image is fictional too; it is not a historical photograph.

The studio window and initial portraits established the style. Later street
scenes used the window as a reference, Ivo used the existing portraits, and
Hugo at the bench used his own portrait. The reference images are part of this
same set. The backgrounds leave room for the player's actual print to be
composited separately. Required lettering is rendered by the game.

| Asset | Role |
| --- | --- |
| [window.webp](../../src/ui/atelier/assets/window.webp) | Studio service window. Original paper-and-ink scene, with space for a customer and approved print. |
| [clem.webp](../../src/ui/atelier/assets/clem.webp) | Clem portrait. Fictional jazz-bar owner in the studio visual style. |
| [mara.webp](../../src/ui/atelier/assets/mara.webp) | Mara portrait. Fictional bakery owner in the studio visual style. |
| [hugo.webp](../../src/ui/atelier/assets/hugo.webp) | Hugo portrait. Fictional watch repairer in the studio visual style. |
| [ivo.webp](../../src/ui/atelier/assets/ivo.webp) | Ivo portrait. Fictional apprentice, using the existing Clem and Hugo portraits as style references. |
| [jazz.webp](../../src/ui/neighbourhood/assets/jazz.webp) | Jazz-bar exterior. Evening street scene using the studio window as a style reference. |
| [bakery.webp](../../src/ui/neighbourhood/assets/bakery.webp) | Bakery exterior. Evening street scene using the studio window as a style reference. |
| [watch.webp](../../src/ui/neighbourhood/assets/watch.webp) | Watch workshop exterior. Evening street scene using the studio window as a style reference. |
| [courtyard.webp](../../src/ui/neighbourhood/assets/courtyard.webp) | Courtyard gathering. An outdoor print gathering setting with space for separate player work. |
| [open-studios.webp](../../src/ui/neighbourhood/assets/open-studios.webp) | Open-studio gathering. A workshop gallery setting with space for separate player work. |
| [first-night-room.jpg](../../src/ui/creative/assets/first-night-room.jpg) | First-night room. A fictional archival-style jazz-bar photograph; not a historical photograph. |
| [hugo-at-bench.webp](../../src/ui/creative/assets/hugo-at-bench.webp) | Hugo at the bench. A keepsake illustration using the existing Hugo portrait as its character reference. |
| [press-bench.webp](../../src/ui/clem/assets/press-bench.webp) | Printshop bench. Generated on 22 November 2026 from the original commission art study, with an open work surface for the player's live proof. |
| [christmas-window.webp](../../src/ui/neighbourhood/assets/christmas-window.webp) | The printshop at Christmas, generated on 9 December 2026. The game draws the approved print separately. |
| [cinema-foyer.webp](../../src/ui/foyer/assets/cinema-foyer.webp) | The Little Cinema, with Mina’s mended chair next to the door. Generated on 9 December 2026. |
| [knit-shop.webp](../../src/ui/foyer/assets/knit-shop.webp) | Bea’s shopfront, painted to match the cinema foyer on 9 December 2026. The game hangs a notice on the door when that print is delivered. |

On 12 December 2026 the same built-in tool painted Yara and six sheets of neighbours. The game shows one portrait at a time, keeping each visitor’s name beside their picture.

| File | Portraits |
| --- | --- |
| [yara.webp](../../src/ui/atelier/assets/yara.webp) | Yara at the studio window. A dance teacher in a plum jacket, waiting for the print for her new class. |
| [customers-street.webp](../../src/ui/atelier/assets/customers-street.webp) | Priya, Mina, Bea, Rosa, Zainab, Oscar. Six fictional neighbours at the studio window, in two rows from left to right. |
| [customers-market.webp](../../src/ui/atelier/assets/customers-market.webp) | Ines, Kofi, Eli, Odile, Sam, Ravi. Six fictional neighbours at the studio window, in two rows from left to right. |
| [customers-shops.webp](../../src/ui/atelier/assets/customers-shops.webp) | Nell, Wren, Juno, Theo, Lu, Ash. Six fictional neighbours at the studio window, in two rows from left to right. |
| [customers-craft.webp](../../src/ui/atelier/assets/customers-craft.webp) | Dev, Florence, Idris, Pip, Yusuf, Tilly. Six fictional neighbours at the studio window, in two rows from left to right. |
| [customers-square.webp](../../src/ui/atelier/assets/customers-square.webp) | Gus, Amara, Bo, Finn, Lorna, Agnes. Six fictional neighbours at the studio window, in two rows from left to right. |
| [customers-lane.webp](../../src/ui/atelier/assets/customers-lane.webp) | Tobias, Saoirse, Malik, Rory, Hana, Ollie. Six fictional neighbours at the studio window, in two rows from left to right. |

The [dance school](../../src/ui/atelier/assets/dance-class.webp) and [anniversary night](../../src/ui/atelier/assets/anniversary-wave.webp) were painted on 12 December 2026 with the same tool, using Yara’s and Clem’s portraits as references. The space for the posters is blank in each painting. The game pins up the two prints recorded in the player’s season.

The [asset manifest](artwork-manifest.json) records the exact files, byte sizes,
SHA-256 hashes and generation intent. WebP assets were encoded with cwebp;
the archive-style photograph was converted to JPEG. The original generation
records have been condensed here to describe the shipped assets without local
machine information.

The print layouts, motifs, lettering, miniature geometry and interface graphics
are drawn by code. Sound is synthesized in the browser. Fonts are bundled from
Young Serif and Atkinson Hyperlegible, with their licences retained in
[third-party notices](../../public/THIRD-PARTY-NOTICES.txt).

README screenshots are captures of the running game, not promotional mockups.
The [content terms](../../CONTENT-LICENSE.md) reserve only rights actually held
and do not assert exclusive copyright in generated material.
