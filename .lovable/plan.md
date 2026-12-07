# Close remaining file-access and playback issues

## Confirmed findings
- Seven remaining security findings cover lesson files, lesson thumbnails, eBook files and covers, and page-builder images. They all concern previously issued links continuing to work after access or publication is withdrawn. Two cover findings and two eBook-download findings describe overlapping paths.
- One Project monitoring finding concerns videos/podcasts stopping or failing to seek after five minutes. The player uses an expiring link without renewing it, and thumbnail caches never expire.
- Shorter link lifetimes reduce exposure but do **not** implement immediate revocation. The earlier 60-second PDF change has this same limitation.

## Proposed fix
**Rule:** A new request for a removed file or ended member access must be denied, while eligible members can finish long lessons without reloading.

1. Replace direct private-file links with controlled delivery that checks current access before each new file request. Keep existing membership tiers, paid-book purchases, trial restrictions, admin previews, and publication rules unchanged.
2. Make video and audio playback support seeking and continued buffering without reloading the lesson. Deny subsequent requests when access actually ends; cancellation scheduled for the end of the billing period must retain access until that date.
3. Deliver thumbnails, book covers, and page-builder images only while their current publication rules allow it. Remove indefinitely cached expiring links and prevent stale responses from restoring withdrawn images.
4. Apply the same protection to feature PDFs so the earlier one-minute workaround is not represented as immediate revocation.
5. Keep tamper-proof access history intact without counting every streaming chunk as a separate resource access.

## Related paths checked in source
| User-facing path | Current behavior |
| --- | --- |
| Learning player, learning list, homepage courses/podcasts, admin content thumbnails | Eligibility/publication is checked when links are issued, not on later file requests. Player and thumbnail links are not renewed. |
| eBook library downloads and cover images | Purchase/membership or publication checked at issuance; old links work for five minutes. Covers load once. |
| Feature-page PDF libraries | Access checked at issuance; 60-second links refreshed every 45 seconds while visible, not checked on every open/download. |
| Connected-app PDF listing | Checks access through the same PDF service; returns resource metadata, not usable file links. No separate delivery bypass found in this handler. |
| Page-builder images, page backgrounds, videos, demo media, file buttons, editor previews and media library | Shared resolver issues seven-day links and caches them indefinitely; requires the same coordinated change. |
| PDF access logger, shared audit writer, live membership helper | Checks/writes at operation time; does not revoke previously issued storage links. Preserve audit rows and current access rules. |
| Stored storage-policy migrations | Direct access is governed by publication/admin rules, but those rules do not revoke already issued signed links. No policy loosening is proposed. |

These are source checks, not successful live-flow tests. Previously paid, sent, refunded, or closed records will remain unchanged.

## Verification
- Add focused authorization tests covering signed-out visitors, eligible members, trials, insufficient tiers, paid eBook buyers, admins, unpublished items, and ended access.
- Test a real uploaded video and podcast beyond five minutes, including seeking and resume; verify active access works and subsequent requests are denied once eligibility ends.
- Test an eBook download, feature PDF, covers, thumbnails, and a page-builder image before and after withdrawal. Check desktop and mobile presentation.
- Mark findings fixed only after the relevant delivery paths are verified. Leave unrelated findings unchanged.

## Technical approach and constraints
- Use shared authorization helpers with the existing live Stripe checks and protected role table; do not add a local subscription table.
- Validate delivery identifiers and authenticate protected requests without putting session credentials in URLs. Use an authenticated media-loading approach for browser video/audio range requests rather than passing reusable storage URLs to the player.
- Support HTTP range requests and correct media response headers. Disable caching that could bypass a new permission check; do not expose service credentials or upstream signed URLs.
- Validate Cloud streaming limits and available media sizes before committing to a delivery implementation. If those limits cannot support existing long lessons, present a compatible delivery-service option before adding a service or cost.
- Old signed links already issued will remain usable until their original expiration, including existing seven-day page-image links. Files already downloaded or media already buffered cannot be remotely erased. External embedded media remains subject to its provider's access controls.

## Approval scope
This is a coordinated change to file delivery, players, image loading, and access checks—not another lifetime adjustment. Application code remains unchanged until this plan is approved.