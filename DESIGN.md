---
name: Look In
colors:
  ivory: "#fff2e5"
  paper: "#fff9f2"
  champagne: "#eed2b8"
  blush: "#fbded8"
  dusty-rose: "#d98791"
  deep-rose: "#a52d45"
  deep-rose-hover: "#862337"
  sage: "#92927a"
  gold: "#c99a4d"
  ink: "#3b1a1f"
  muted: "#6e4c4e"
typography:
  headings: "Playfair Display"
  body: "Montserrat"
rounded:
  card: "14px"
  button: "99px"
---

# Look In design

Source: the theme board, [docs/brand/theme-board.webp](docs/brand/theme-board.webp) (given 2026-11-29).
Mood: elegant, feminine, timeless, festive. Tokens live at the top of `src/app/(store)/store.css`.
The admin (`/admin`) follows the Shopify admin's layout instead (owner's request, 2026-11-29): dark top bar with order search, grey sidebar, white cards on light grey, black primary buttons, Shopify's badge colours, system font. Only the LOOK IN wordmark keeps Playfair Display.

## Colour
- Ivory is the page; champagne and blush own whole sections (strip, featured piece, services, footer).
- Deep rose is for headings, buttons and highlights. Body text is ink, secondary text muted.
- Gold and dusty rose are decoration only: too light for text.

## Type
Playfair Display for headings, the wordmark and the tagline "Timeless Elegance. Always You."
Montserrat for everything else.

## Components
- Buttons are pills: filled deep rose, or outlined.
- Section titles are centred with a thin gold rule and a rose diamond under them. No labels above headings.
- Every page but home opens with a banner: the hero's silk, the title, the gold rule, one line, three petals at the edges (`Banner` in `parts.tsx`).
- Pages that would end thin (product, cart, about, a missing kurti) close with four more kurtis, same category first (`MoreKurtis`).
- Under a product's buttons, and on About, the service lines that hold today show as a ruled list with icons; COD only where the kurti allows it.
- Footer: wordmark and tagline, then Categories, Shop and Help in three short columns.
- Category cards: silk ground with a fine gold frame, one fine garment drawing, name, three petals.
- Product cards: the photo is the card; name, price and colour centred under it.
- Filters and sizes are pill chips; the chosen one is filled deep rose; a sold-out size is struck through.
- Shop filters: a row of category pills ("All" first), then one ruled bar with the count, "Clear filters" and three pill drop-downs (Size, Colour with swatches, Sort), one open at a time. A drop-down with a choice is tinted blush and names it. On a phone the categories slide sideways and each drop-down panel spans the bar.
- The cart opens in a drawer from the right; payment choices are two bordered rows, the chosen one blush.
- Blog list: pills to jump to a topic, then full-width grids of cards with the category cards' gold frame; where a row would be left short, cards widen onto silk with a petal. Two to a row on a tablet, one on a phone.
- A guide: contents on the left, text in a column of about 680px, "Read next" and size-guide links on the right (both side columns stay in view). Below 1200px they share one side column; on a phone the contents fold away above the text.
- Icons are line drawings in `src/app/(store)/icons.tsx`.

## Imagery
- Hero: headline, one line and a button, centred, then seven cards in five equal columns, bottoms aligned: two stacked, one at 90% height, one at 76%, one at 90%, two stacked (layout the user gave on 2026-11-29: 1344 by 470px at a 1520px screen; wider screens scale cards, headline and page edges up to keep the same share). Plain silk (`silk.webp`) with lotus and petals in layers; the large flower stands behind the cards. A phone shows the three middle columns.
- Hero sample pictures (`public/images/ref/`) show in development only; otherwise each card is a labelled placeholder.
- Flowers, leaf and petals (`flower-*`, `leaf-right`, `petal-*.webp`) are cut from the supplied artwork, `docs/brand/hero-lotus.webp`; petals have light and shade baked in.
- Kurti photos stay in full colour. Until real ones exist, tiles are labelled placeholders.

## Motion
Depth in the hero, back to front: soft pale petals, the photos on deep shadows, crisp flowers and petals, large out-of-focus petals.
- Petals tumble into place as the page opens.
- With a mouse, each layer moves by its own amount and the photos tip very slightly (`src/app/(store)/depth.tsx`).
- While scrolling, near layers pass faster than far ones, where the browser supports it.
- All of it is off when the visitor asks for reduced motion.

## Other homepage designs
The owner picks the homepage on the admin's Design page (asked for 2026-11-30). "Classic" is everything above. Five others each have their own colours and typefaces, with no silk, lotus or petals (`src/app/(store)/home/themes.css`). They colour the menu and footer too, on the homepage only. All keep the same words, real kurti photos and menu sections.

| Design | World | Colours | Type | Shape |
|---|---|---|---|---|
| Block print | hand-printing workshop | indigo, madder, undyed cotton | Young Serif, Hanken Grotesk | split opening, printed border, square categories |
| Studio | fashion magazine | white, black, cobalt | Bodoni Moda, Figtree | very large headline, uneven picture grid, category list |
| Haveli | sandstone mansion | terracotta, teal, sand | Marcellus, Mukta | arched windows, categories first |
| Midnight | festival night | deep green, marigold | Rozha One, Hind | full-width opening, sliding row, round categories |
| Bazaar | cloth market | turmeric, tomato, peacock | Bricolage Grotesque, Karla | colour blocks, a row per category |

Their opening pictures (`public/images/layouts/`) were made with ChatGPT on 2026-11-30. They are decoration, never shown as Look In's kurtis. The small pictures on the Design page (`thumb-*.webp`) are screenshots with the demo products.

## Not used from the board or the hero reference
Search, account, wishlist and bag icons (not working features), a Categories drop-down, and "Free shipping above ₹999" until the client confirms it.
