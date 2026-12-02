# Office and field workspace

The office links to `/office/workspace.html` for financing, phase requirements, document versions, on-site signatures, weekly shifts, multiple crew members, equipment, return reports and department handoffs. `/office/team.html` provides restricted assigned-job information. Customer access and outgoing customer updates are held during the build. The customer-financing page is an authenticated staff preview.

## Deploy and validate

For a fresh environment, apply `online/workspace-schema.sql` and `online/workspace-office-save.sql`. They preserve records, keep writes behind office authorization, expose a boolean-only crew-access check, serialize booking conflicts and version jobs across editors. Deploy both Edge Functions with their pinned `deno.json` and complete relative dependencies. `office-api` also needs its existing PDF and inline-evidence modules. Both functions authenticate inside their handlers; gateway JWT verification is disabled for that configuration.

Run `npm run build:workspace` after changing workspace assets or shared models. It reuses the published pinned Supabase SDK and copies assets into `docs/office/` and shared server models into the workflow function. It does not publish private packets or create real customer records. Private records, generated packets, credentials and signatures belong in Supabase, never in Git.

Normal validation uses `npm test`. Offline validation can use the existing pinned PDF bundle with `NODE_OPTIONS='--import=./online/vendor-test-loader.js' node --test`. Legacy server integration tests need permission to listen on localhost. Verify an office login and an enabled assigned crew account in a browser after publishing.

## Scheduling and handoffs

Outdoor bookings and release require applicable phase reviews and evidence, field copies of required documents, actual 811 ticket windows/responses when digging, qualified assigned people/equipment, no overlaps, verified agency appointment hours and a dry NWS forecast covering the entire shift. Missing/out-of-range forecasts block firm outdoor bookings. Future work stays unscheduled until forecast coverage is available. Actual transport-route conditions need their own review. Maintain agency closures and actual appointment availability. Existing job dates remain unverified legacy dates until reviewed; migration does not claim existing work was approved or completed.

Crew return reports retain reason, stage left, completed/remaining work, quantities and evidence. Return-code rates start blank. Actual configured rates with contract authority create internal proposals only. A crew report does not verify final inspection, customer acceptance or a customer charge. Handoffs route unresolved holds, dispatch, completion review and reconciliation to the responsible department.

## Crew accounts, originals and offline records

Enable access only for the actual employee email under **Crew & rosters**. The verified enabled account sees assigned field records without office-wide or financing access. Sign-in uses the existing allowed `login.html` callback. No invitations are sent automatically.

Crew users can retain their work packs and original documents on their own devices, record uploads/signatures/reports offline and synchronize for server verification. Firm bookings and release require a connection. Sign-out clears work-pack copies; pending records can be backed up before sign-out. Keep the device and browser profile private.

Signing requires the exact original, actual signer/capacity, express consent, original hash and accepted method. Agency-required portals, notarization and wet signatures remain controlling. Capture creates a separate PDF counterpart and audit event; original bytes are unchanged. The office reviews signatures and authority separately. Changes to accepted signed wording require a separate signed change notice.

Uploads can be grouped with an explicitly selected prior version or a unique matching filename group. Ambiguous matches remain separate for office review. Old files and the source wording remain retained.

## Financing and customer release

The separate financing job type includes six reusable branded packet catalogs and fifteen closing checks. Unknown facts remain blank. Assignment requires full funding, applicability review, account certification, lien review and signed evidence. A zero stated rate does not establish an exemption or zero APR. Changes to assigned terms require actual reviewed signed change-notice evidence.

`CUSTOMER_RELEASE_HOLD` remains enabled. Customer access, customer releases and delivery flags are blocked while the site is being built. Staff previews whitelist customer-facing information/documents; purchaser pricing, compensation, W-9 records and internal notes stay private. No compensation, customer fee, collection action or outgoing update is posted automatically.

## Reusable letterhead and contract layouts

Documents & signatures includes private blank Word masters with content controls, fillable PDF masters and in-app wording editors. The header uses current company details for new in-app copies. Customer identity fields can be refreshed from the profile. Saving creates a new version; long wording flows onto additional portrait pages. Downloaded masters contain the branding version shown when prepared.

Upload a filled PDF as a new version and use **Finalize filled PDF copy** before on-site signing. Finalizing saves a separate PDF with field appearances fixed and does not rewrite the template. Signature preparation/capture rejects editable PDF fields and requires a finalized PDF. Signed originals cannot be finalized again or rewritten.

Company branding is read from the private `workspace-brand-asset` registry. Original logo bytes are retained in the company file library and served only after staff or enabled-crew authorization. New documents use that source without a fallback graphic. Correcting a blank master creates a new version and retains previous files. Signed job documents are unchanged.
