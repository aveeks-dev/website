# Road inspection review

[Open the synthetic Cedar Loop route](https://aveeks-dev.github.io/website/road-review/). Approve frame 014 and open **Import review → Try example audit**. The example describes a patch at 014 and agrees with the prediction at 019. Compare the revisions. Adding the eligible decision leaves your choice at 014 intact.

## Resume in this tab

Select **Resume after reload** to keep the current frame, decision log and unfinished correction in session storage. Saving is off by default. Save or cancel a correction before switching frames. Cancel removes the draft. Turning off recovery removes the saved copy and leaves the open review intact.

The app validates the audit and draft before restoring them. A failed write leaves the active review available for export, but a reload may restore an older copy. If tab storage is unavailable, copy unfinished notes separately. Duplicating a tab can copy its initial session state. Changes in separate tabs stay independent.

## Resume from an export

Export JSON before closing the tab. The file includes committed decisions only. In another tab, use **Import review** to select that file. Review the proposed additions and confirm to resume at the first unreviewed frame. Undo removes one decision at a time. The app has no server storage and reads files locally, up to 8 MB per import.

The importer rebuilds the report from its decision log and checks it against the recorded frame metadata, final decisions and reviewed count. This checks internal consistency only. It cannot verify who wrote an audit.

For each frame, local decisions must exactly match the beginning of the imported history, including timestamps, labels and evidence. New decisions are appended in file order. Identical or older copies add nothing. Divergent histories remain separate even if both end with the same label. A later timestamp alone never overrides an existing decision.

Run `node --test model.test.mjs` to exercise validation, history merging, export and queue navigation.
