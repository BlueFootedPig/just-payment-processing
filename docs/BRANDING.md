# Just Payment appearance and brand themes

Just Payment should feel simple, familiar and durable. The warm leather direction
borrows from a well-kept shop counter: ivory paper, cognac and saddle leather,
and espresso ink. Controls stay clean and readable. Detailed leather illustration
can appear in brand artwork; avoid textures behind addresses, amounts and buttons.

## Saved blue themes

The existing blue palettes remain supported and unchanged. Their API values
remain `classic`, `light` and `dark`. Classic blue remains the library default;
Light blue remains the transfer demo's initial appearance. A new appearance
preview does not change existing merchant defaults.

| Preset | Surface | Fields | Text | Primary action |
| --- | --- | --- | --- | --- |
| Classic blue | `#102541` | `#183657` | `#FFFFFF` | `#60A5FA` |
| Light blue | `#FFFFFF` | `#F8FAFC` | `#17202A` | `#1D4ED8` |
| Dark blue | `#0B1729` | `#142840` | `#F9FAFB` | `#60A5FA` |

## Warm leather preview

Use `theme: { preset: 'leather' }` in a merchant configuration. This is a
separate optional preset, not a replacement for the saved blue themes.

| Role | Color |
| --- | --- |
| Warm ivory surface | `#FAF6EF` |
| Cream paper fields | `#FFFAF3` |
| Espresso text | `#352820` |
| Muted leather text | `#6B5746` |
| Saddle-brown buttons, links and emphasis | `#795238` |
| Leather field boundaries | `#9A7A5B` |
| Automatic-change labels | `#6B4933` |
| Automatic-change borders and focus | `#946038` |
| Successful settlement | `#326344` |
| Errors | `#9F3026` |

There is no blue/purple brand accent in this preset. Green and red communicate
status, with explicit text; they are not additional brand colors. Button text
is selected automatically for contrast. Native form controls use light color
scheme. The demo adds a restrained serif title while form controls retain system
fonts. Merchant font, corner and primary-color overrides remain available.

Text/status colors target at least 4.5:1 against their surface; field boundaries
and changed-field borders target at least 3:1 against the field background.
Automated checks cover these ratios for every preset. A warm appearance must
never make an active transfer look confirmed or imply custody/payment guarantees.

## Compare appearances

Open `/?theme=leather` for the warm transfer page or
`/?mode=branding&theme=leather` for the appearance-only checkout preview.
Use Appearance on the transfer page to compare all saved themes. Its selection
is reflected in the URL and passed to transfer/donation checkout. The selector
is disabled while a checkout is active so its appearance remains stable.

The customization page clears any previous primary-color override when selecting
a new preset, allowing the preset to display faithfully; a new custom color can
then be chosen. Appearance query parameters never enable Live networks or supply
payment destinations. The warm leather demo uses the JP wallet logo alongside the color system.

The warm leather demo now pairs the palette with the approved espresso JP, cognac transfer arrow and parchment wallet artwork at `/jp-wallet-leather.png`. This is demo-owned artwork; merchant logo overrides and library defaults remain independent.

## Merchant identity and provider attribution

Merchant name/logo configuration owns the checkout header. Logos fit within a
128px-wide, 40px-high area with preserved aspect ratio; long merchant names wrap.
The provider footer always reads **Powered by Just Payment**, including when only
a merchant name or only a logo is supplied. It uses 12px readable muted text and
a small monochrome JP wallet mark (28 by 20px), separated from payment controls.
The mark is a local inline SVG that follows theme colors, with no remote image
request or large raster asset. It is decorative for screen readers; the provider
name remains actual text. The footer adds no navigation or focus stops during
payment. Merchant image failures cannot remove provider attribution. This applies
to classic, light, dark, warm leather, donation and appearance-preview screens.
