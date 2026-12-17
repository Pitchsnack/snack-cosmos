# Hooks
- Every Grid | Split | List page opens cards through useBrowseCardOpener (Grid/List pop-up, Split/Profiles panel); card clicks never set the view, layout or saved view, and test/browse/card-click-rule.test.tsx mounts each page to keep it so. Admin Startups Directory keeps its own opener (tab/edit options) under the same test.
