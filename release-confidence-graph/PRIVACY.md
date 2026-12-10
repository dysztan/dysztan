# Privacy Policy — Release Confidence Graph

**Effective date:** 10 December 2026
**App:** Release Confidence Graph (Atlassian Forge app for Jira and Confluence)
**App owner:** Kiki Diski
**Contact:** muhammaddiski166@gmail.com

## Summary

Release Confidence Graph does **not store personal data**. It has no
database, key-value store, entity-property storage, analytics, advertising,
or tracking of its own, and it does not send your data to any external
server or third party.

## What the app accesses

The app runs entirely on Atlassian Forge. When you use it, it reads data
from your own Atlassian site **as you** (Forge `asUser`), so it can only
see what your account is already allowed to see:

- **Jira:** issues and fix versions in the project you choose to assess,
  used to compute a deterministic GO / NO-GO release verdict with evidence.
- **Confluence:** release-notes pages found by search, used as a readiness
  signal.
- **Atlassian Teamwork Graph:** read-only connectivity/context checks.

This data is processed in memory during the request to produce the verdict
shown to you. It is not copied, retained, or stored by the app after the
request completes.

## What the app writes

The app writes to your site only when you explicitly ask it to:

- **Create release action plan:** creates Jira Tasks for release blockers in
  the same project, at your request.
- **Setup wizard sample:** creates sample issues, a sample fix version, and
  a sample Confluence release-notes page so you can try the app.

Anything created this way lives in your own Jira/Confluence site, under
your control, and can be edited or deleted by you at any time.

## What the app does not do

- It does not store personal data (including account IDs) in any app-owned
  storage.
- It does not use cookies, analytics, advertising, or tracking pixels.
- It does not sell, rent, or share data with third parties.
- It does not make requests to external servers outside Atlassian.

## Platform processing

The app is hosted on Atlassian Forge. Atlassian processes data needed to
run Forge apps (for example, platform logs) under Atlassian's own privacy
policy and terms, which apply in addition to this policy.

## Data retention and deletion

Because the app stores no personal data, there is no app-held data to
retain or delete. Uninstalling the app removes its access to your site.
Content the app created at your request (such as action-plan Tasks or
sample data) remains in your site until you delete it.

## Changes to this policy

If this policy changes, the updated version will be published at this same
URL with a new effective date.

## Contact

Questions about this policy: muhammaddiski166@gmail.com
