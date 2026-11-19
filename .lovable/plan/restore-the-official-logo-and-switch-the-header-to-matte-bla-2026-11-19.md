# Restore the official logo and switch the header to matte black

## What changes
- **The drawn logo is removed.** Your attached "asmar — Rover & jaguar parts" image becomes the logo everywhere, never cropped or stretched.
- **Hero banner:** deep matte black (#0A0A0A), about 210px tall, with your logo centered. The subtitle "إدارة كتالوج ومخزون قطع غيار لاند روفر وجاغوار" sits underneath in soft light gray. A thin British Racing Green line and a soft green glow run along the bottom edge.
- **Top bar:** the same matte black with a subtle dark-green bottom border. Your logo sits on the right, about 44px tall, with no box around it. The links (الكتالوج، المصاريف، التقارير) are light gray, and the active one is green (#0F4C36) with white text.
- **Unchanged:** the search card, the "+ سيارة" button (stays green), the car cards, and the rest of the pages.
- **Report printout:** the printed report header uses the same logo on a black strip.

## Technical details
- Upload the attached JPG to Lovable Assets as-is (`asmar-official-logo.jpg`). The image's black is about #030303, so it is shown with `mix-blend-mode: lighten` on the #0A0A0A backgrounds. This hides the rectangle edge without editing the image.
- The image has empty black padding around the logo. Instead of cropping the file, it is sized with `object-contain` and a fixed height. That padding makes the visible logo a bit smaller at a given height, so the nav uses `h-12` and the hero uses about `h-40`.
- `Brand.tsx`: delete `AsmarLogo`; `ShopLogo` renders the `<img>`. `Nav.tsx`: imports the image, black background, link color updates.
- `styles.css`: new tokens `--header-bg` (#0A0A0A), `--header-fg`, `--header-border`, `--brand-green` (#0F4C36); remove `--logo-*` tokens and `bg-mesh`; add a `bg-header-glow` utility for the bottom glow.
- Remove the old 3D logo/wordmark asset pointers if nothing references them anymore.
