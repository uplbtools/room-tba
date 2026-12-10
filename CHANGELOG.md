# [2.58.0](https://github.com/uplbtools/room-tba/compare/v2.57.1...v2.58.0) (2026-12-10)


### Bug Fixes

* add the .js extension to #lib/utils/types imports ([#1369](https://github.com/uplbtools/room-tba/issues/1369)) ([a3045fc](https://github.com/uplbtools/room-tba/commit/a3045fc33b4002bebc4eaa54cca3e5ad23bc73dd))
* **amis:** keep seminar, special topics and field work classes ([#1567](https://github.com/uplbtools/room-tba/issues/1567)) ([65a1e20](https://github.com/uplbtools/room-tba/commit/65a1e2066e9d44b106dbfa951cfb9e29c305d2ab))
* **amis:** room matching for prefix aliases and zero-padded codes ([#1640](https://github.com/uplbtools/room-tba/issues/1640)) ([cf00bee](https://github.com/uplbtools/room-tba/commit/cf00bee53d558e45de89a5f6f268256453c4fa79))
* **api:** key rate limits on the Vercel client IP ([#1377](https://github.com/uplbtools/room-tba/issues/1377)) ([d6a8301](https://github.com/uplbtools/room-tba/commit/d6a83017d98426ea07ee400af38b4e7fa144243c))
* **api:** page GET /api/classes like main ([#1690](https://github.com/uplbtools/room-tba/issues/1690)) ([fb8e8c5](https://github.com/uplbtools/room-tba/commit/fb8e8c5fbb989545d81fb1c90e34150bf98e108b))
* **api:** the position routes await the session check ([#1429](https://github.com/uplbtools/room-tba/issues/1429)) ([9f39030](https://github.com/uplbtools/room-tba/commit/9f3903062fd1f38a09997a81f47de8e595346be2))
* **auth:** declare the Turnstile env vars so sign-in works with the unconfigured flag ([#1666](https://github.com/uplbtools/room-tba/issues/1666)) ([d23d8f2](https://github.com/uplbtools/room-tba/commit/d23d8f243e2cba3987ea4ed3922bfac9bd84ca6f))
* **auth:** rate limits shared across instances, with account backoff ([#1417](https://github.com/uplbtools/room-tba/issues/1417)) ([570ff51](https://github.com/uplbtools/room-tba/commit/570ff516c82699c33bc89475497e86d9406ac48e))
* **auth:** reject sign-in and sign-up when Turnstile has no secret ([#1375](https://github.com/uplbtools/room-tba/issues/1375)) ([68fbcf8](https://github.com/uplbtools/room-tba/commit/68fbcf8b4ea652c19ef45a3fc2755d6a5bec0587))
* **browse:** stop passing an undefined id to openDivision ([a786272](https://github.com/uplbtools/room-tba/commit/a7862722805ef7567b516bb7f15d0fdfeab6cf6e))
* **copy:** plain sentences in API and lib messages ([#1573](https://github.com/uplbtools/room-tba/issues/1573)) ([ec43a80](https://github.com/uplbtools/room-tba/commit/ec43a80fe83ee23781ac4d09b6f09751a6434b2c)), closes [#1425](https://github.com/uplbtools/room-tba/issues/1425)
* **copy:** plain sentences in modals, planner and editor ([#1571](https://github.com/uplbtools/room-tba/issues/1571)) ([c89716a](https://github.com/uplbtools/room-tba/commit/c89716a8354f2620c76c1a9c0a7bdfc6880c9574)), closes [#1423](https://github.com/uplbtools/room-tba/issues/1423)
* **copy:** plain sentences in the app shell components ([#1572](https://github.com/uplbtools/room-tba/issues/1572)) ([bfde8a0](https://github.com/uplbtools/room-tba/commit/bfde8a00a3b43cf07d087150742a7da9f8e14977)), closes [#1426](https://github.com/uplbtools/room-tba/issues/1426)
* **copy:** plain sentences in the place panels ([#1569](https://github.com/uplbtools/room-tba/issues/1569)) ([5d1561c](https://github.com/uplbtools/room-tba/commit/5d1561ca7bbf70a11b6cc4efde5a589e27e5d0ea)), closes [#1421](https://github.com/uplbtools/room-tba/issues/1421)
* **copy:** plain sentences on the static pages ([#1570](https://github.com/uplbtools/room-tba/issues/1570)) ([b42a8cc](https://github.com/uplbtools/room-tba/commit/b42a8cccbc747e7403d83d7937be1ce1d3e8c53a)), closes [#1422](https://github.com/uplbtools/room-tba/issues/1422)
* **db:** class and final exam queries read rooms.code ([#1393](https://github.com/uplbtools/room-tba/issues/1393)) ([ba65e38](https://github.com/uplbtools/room-tba/commit/ba65e381738e3652ab8157c25fabae6ef4570196)), closes [#1370](https://github.com/uplbtools/room-tba/issues/1370)
* **db:** name the rooms code column code ([#1370](https://github.com/uplbtools/room-tba/issues/1370)) ([970ef7e](https://github.com/uplbtools/room-tba/commit/970ef7ed51555fa9d9606105be96da54a258e5a7))
* **db:** restore safe migration path ([11b4bac](https://github.com/uplbtools/room-tba/commit/11b4bac99c105aaacaaf4a1a123025051d7dc248))
* **db:** update migration scripts to prevent schema drift ([041b628](https://github.com/uplbtools/room-tba/commit/041b628363744dc8bc2cf13109aa80062c34afbb))
* drop vite-plugin-pwa in favor of sveltekit-native service worker ([74a5aec](https://github.com/uplbtools/room-tba/commit/74a5aecd500797bdeca93c7a54d8f741a41d09ef))
* **entity:** the share link no longer imports the deleted CopyLinkButton ([#1372](https://github.com/uplbtools/room-tba/issues/1372)) ([239e0db](https://github.com/uplbtools/room-tba/commit/239e0db08f86181fbc442dd7c3598313e8600a3b))
* **env:** declare R2, Resend and public env names ([#1689](https://github.com/uplbtools/room-tba/issues/1689)) ([41f3d3b](https://github.com/uplbtools/room-tba/commit/41f3d3b13effa73dac0a59d7de60e93178f30cb2))
* **finals:** read course prefixes with digits like SF1 104 ([#1638](https://github.com/uplbtools/room-tba/issues/1638)) ([773e726](https://github.com/uplbtools/room-tba/commit/773e726b0e6b344d2c2e389812f002a8a64eecd7))
* **images:** accept legacy photo drafts ([2f251ee](https://github.com/uplbtools/room-tba/commit/2f251eef15704b6d6b6558047a29acef7ac776f2))
* **images:** enforce photo write invariants ([3d39455](https://github.com/uplbtools/room-tba/commit/3d39455fccf9b412ea925a39fcd9d51eec6e2677))
* **images:** preserve attributed editor drafts ([8cc9c90](https://github.com/uplbtools/room-tba/commit/8cc9c90b8d1d7cf65b2a9d70ce63d968e1eb3e7e))
* **images:** validate bundled photo patches ([cda3bfc](https://github.com/uplbtools/room-tba/commit/cda3bfcc7cded6ab59bbf0c8cec8ead8aae0bfe6))
* **images:** wire uploader callbacks ([c996d45](https://github.com/uplbtools/room-tba/commit/c996d45450e3fb555387df7cfb3f4f830efb69af))
* **leaderboard:** ledger rows get their kind, and a restore stops undone edits from scoring ([#1477](https://github.com/uplbtools/room-tba/issues/1477)) ([6477b39](https://github.com/uplbtools/room-tba/commit/6477b3911f2914bf495f7deb9d38b99edb5a2da9))
* **map:** browse lists sit in the info panel ([#1456](https://github.com/uplbtools/room-tba/issues/1456)) ([573558c](https://github.com/uplbtools/room-tba/commit/573558c40b336fd38d7f6172cc62c5c1a32089a2))
* **map:** bundle the maplibre worker so the built map draws ([#1392](https://github.com/uplbtools/room-tba/issues/1392)) ([2c53fff](https://github.com/uplbtools/room-tba/commit/2c53fffb96d8001f83eb52a8731d8c082c312203))
* **map:** contributor sign in opens from the menu again ([#1404](https://github.com/uplbtools/room-tba/issues/1404)) ([b46bc48](https://github.com/uplbtools/room-tba/commit/b46bc48f9a273fbc588a51bcac44c08f8db75dec))
* **map:** entity links and browse lists use ids ([#1406](https://github.com/uplbtools/room-tba/issues/1406)) ([1aeb1a6](https://github.com/uplbtools/room-tba/commit/1aeb1a6ab5b65f265084a34bf4b11e51b8810778))
* my location and reset north buttons on the map ([#1381](https://github.com/uplbtools/room-tba/issues/1381)) ([3549428](https://github.com/uplbtools/room-tba/commit/3549428123a579cb7361294a13e9d2f205480ecd))
* **observability:** wire the bootstrap that the migration orphaned ([f3c1800](https://github.com/uplbtools/room-tba/commit/f3c18000b74bcbbad6041c329b9adf531aa01988))
* **og:** pin @vercel/og to 1.0.1 so the build finishes ([#1390](https://github.com/uplbtools/room-tba/issues/1390)) ([1812576](https://github.com/uplbtools/room-tba/commit/1812576103344382dce232db7f13039ee6abe7bb))
* **org:** match the org panel layout to the place and building panels ([#1651](https://github.com/uplbtools/room-tba/issues/1651)) ([d00b23b](https://github.com/uplbtools/room-tba/commit/d00b23b38c72b94640393132840ec848381641e2))
* **photos:** hide Street View captured before 2022 ([#1637](https://github.com/uplbtools/room-tba/issues/1637)) ([5053987](https://github.com/uplbtools/room-tba/commit/5053987bb4e3bff98406c57e6659ba0b8d8c26a5))
* **planner:** color grid blocks by class type ([#1648](https://github.com/uplbtools/room-tba/issues/1648)) ([08477f4](https://github.com/uplbtools/room-tba/commit/08477f48fc89c3bdacb8270a79c0380cff657ad3))
* **planner:** friends grid shows busy time as empty ([#1678](https://github.com/uplbtools/room-tba/issues/1678)) ([cb9e293](https://github.com/uplbtools/room-tba/commit/cb9e293520e559b199d151dc7a64937c6a3406cf))
* **planner:** import a share link into the empty plan instead of a second tab ([#1660](https://github.com/uplbtools/room-tba/issues/1660)) ([abb729b](https://github.com/uplbtools/room-tba/commit/abb729b5a9a153c716976410341d535e27353d0a))
* **planner:** keep Friends open while typing ([#1659](https://github.com/uplbtools/room-tba/issues/1659)) ([f9717e6](https://github.com/uplbtools/room-tba/commit/f9717e6660d9e351205213c8282336592d52fc61))
* **planner:** let the planner scroll on phones and hide map controls there ([#1661](https://github.com/uplbtools/room-tba/issues/1661)) ([32d5d7c](https://github.com/uplbtools/room-tba/commit/32d5d7c04beb0dc83cd697f7a85a640e86263b6b))
* **planner:** opening the planner no longer creates plans in a loop ([#1391](https://github.com/uplbtools/room-tba/issues/1391)) ([0b1ab22](https://github.com/uplbtools/room-tba/commit/0b1ab220a0e32cd90524f317b2a2954e1295b5d9))
* **planner:** raise the planner's small text one step ([#1645](https://github.com/uplbtools/room-tba/issues/1645)) ([c9ac6c4](https://github.com/uplbtools/room-tba/commit/c9ac6c44a189a78382f5220e70149ca9fcea21ea))
* **planner:** show saved plans on first load and keep panels inside the screen ([#1401](https://github.com/uplbtools/room-tba/issues/1401)) ([7b9e3f9](https://github.com/uplbtools/room-tba/commit/7b9e3f9788c717c2263e32dfb0b2b8e83a2c054a)), closes [sveltejs/svelte#18895](https://github.com/sveltejs/svelte/issues/18895)
* **planner:** the planner fills the panel height under the search on desktop ([#1684](https://github.com/uplbtools/room-tba/issues/1684)) ([12dfa53](https://github.com/uplbtools/room-tba/commit/12dfa53e803499a852c73f6acdc863a3c1053d1a))
* port main's helper fixes ([#1376](https://github.com/uplbtools/room-tba/issues/1376)) ([25db416](https://github.com/uplbtools/room-tba/commit/25db416308a1b2a7b27f7c813792f0a6c9eebf5a))
* **pwa:** serve a service worker that removes the old Astro one ([#1673](https://github.com/uplbtools/room-tba/issues/1673)) ([81d1b0c](https://github.com/uplbtools/room-tba/commit/81d1b0cd0595ff329ed11ba7c9a39935fc813c19))
* railway deployment error due to vercel-specific features ([bcdb4b6](https://github.com/uplbtools/room-tba/commit/bcdb4b68f3ca1fe5fa67159698b474798b0951d3))
* **redirects:** old slug links land on the id routes ([#1407](https://github.com/uplbtools/room-tba/issues/1407)) ([db9157a](https://github.com/uplbtools/room-tba/commit/db9157acb137c97eb9449783b3c3cb39de795808))
* refactor imports and update dependencies ([a726eea](https://github.com/uplbtools/room-tba/commit/a726eeaf87f915db304548682c6e39545340b0e9))
* reimport scripts from main branch ([b99ed6c](https://github.com/uplbtools/room-tba/commit/b99ed6c4253b5d98da7956b8130b616832d2f2cf))
* restore contributor image uploads ([5cbfaae](https://github.com/uplbtools/room-tba/commit/5cbfaaea50c937179ad8ba9b43fb4c0928e6b106))
* **rooms:** say when a room has no classes this term ([#1398](https://github.com/uplbtools/room-tba/issues/1398)) ([11e858a](https://github.com/uplbtools/room-tba/commit/11e858a142f847e47769709fcba981a52b0ef0dc))
* **root:** keep the query string when redirecting to /map ([#1410](https://github.com/uplbtools/room-tba/issues/1410)) ([e5ffd66](https://github.com/uplbtools/room-tba/commit/e5ffd664824fd510d1c25560d45e541efa4275a2))
* **schedule:** import Weekday from schedule-import types ([fc2dd51](https://github.com/uplbtools/room-tba/commit/fc2dd5101c3d8540c0a9569ce39ea541ff7d4a5d))
* **scripts:** import from the rewrite's folders ([#1576](https://github.com/uplbtools/room-tba/issues/1576)) ([5781ed3](https://github.com/uplbtools/room-tba/commit/5781ed3c3139bcb65697c43a1e416344e698d071))
* **search:** list close matches when a room number finds nothing ([#1650](https://github.com/uplbtools/room-tba/issues/1650)) ([395d3c8](https://github.com/uplbtools/room-tba/commit/395d3c8f5cf8d0e065bb205ed44a6a2d060de5cd))
* **search:** restoring list url navigation ([c9df7a3](https://github.com/uplbtools/room-tba/commit/c9df7a3198e6d45554ea172430982d851517db2b))
* **search:** restoring search functionality in room TBA migration ([ae499aa](https://github.com/uplbtools/room-tba/commit/ae499aa0d39d6e6fcab9e4b02599b897f0a7ec60))
* **search:** route suggestion clicks through the entity-urls mapping ([6f80421](https://github.com/uplbtools/room-tba/commit/6f804211c0a771eef0f6ecda6d1e6bb3edac6500))
* **settings:** group related actions ([#1568](https://github.com/uplbtools/room-tba/issues/1568)) ([7c35278](https://github.com/uplbtools/room-tba/commit/7c35278e73a7d9aba7e8169ccb894b0d6cacc937))
* **stores:** add missing .js extensions on relative store imports ([650e5d5](https://github.com/uplbtools/room-tba/commit/650e5d528c980dc7d9a53787746c771ab22647c4))
* **stores:** break the module-init cycle behind 'TermStore is not a constructor' ([afb4bbc](https://github.com/uplbtools/room-tba/commit/afb4bbc3587ddf264eb49c81302c17d521854688))
* **stores:** repoint browse-campus at the split store modules ([0e6ec15](https://github.com/uplbtools/room-tba/commit/0e6ec1598890b6245568fc0ae37095d801ad7639))
* **transit-map:** every route stays visible where routes share a road ([#1469](https://github.com/uplbtools/room-tba/issues/1469)) ([e7e5e8e](https://github.com/uplbtools/room-tba/commit/e7e5e8ea093f2575f1fd8588760bb8df882a0fa5))
* **transit-map:** tie stop names and exit labels to their markers on the printable sheet ([#1460](https://github.com/uplbtools/room-tba/issues/1460)) ([6c6248d](https://github.com/uplbtools/room-tba/commit/6c6248db1049943b547da605c6194d3f6af96a08)), closes [#1459](https://github.com/uplbtools/room-tba/issues/1459)
* **transit:** validate reportJeep input with valibot ([#1551](https://github.com/uplbtools/room-tba/issues/1551)) ([ec0c3f6](https://github.com/uplbtools/room-tba/commit/ec0c3f6c4e4222f4bb6993ce5f097049b9a6dad8))
* type errors on live pages ([#1379](https://github.com/uplbtools/room-tba/issues/1379)) ([6f9d7f5](https://github.com/uplbtools/room-tba/commit/6f9d7f5a636a3d0972a1fd024bb77c2f85f455e3)), closes [#lib](https://github.com/uplbtools/room-tba/issues/lib)
* update pwa logic ([206f81b](https://github.com/uplbtools/room-tba/commit/206f81be8486a3fde3889a86807958c37acfa992))
* **upload:** remove admin upload route ([765b406](https://github.com/uplbtools/room-tba/commit/765b4065e8e9056ccfcdf510ddb1c81d35c7979f))
* **upload:** route contributor photo suggestions ([035c81e](https://github.com/uplbtools/room-tba/commit/035c81e721a5e923d2c915a5076eae3a365f6ebd))
* **upload:** route image callers explicitly ([eaa85e6](https://github.com/uplbtools/room-tba/commit/eaa85e6b32b1be59fc94656eb43e22d35b12f412))
* **wiki:** prerender the wiki so authors and edit dates come from the build ([#1467](https://github.com/uplbtools/room-tba/issues/1467)) ([44fdafd](https://github.com/uplbtools/room-tba/commit/44fdafdcb057a735e70795a1a4df6ea74b6d6f7f))


### Features

* **account:** daily review digest switch in account settings ([#1490](https://github.com/uplbtools/room-tba/issues/1490)) ([afa7a6a](https://github.com/uplbtools/room-tba/commit/afa7a6ab7fd9b9848c4a98638acae3c7c63541e1))
* **account:** request editor access, admins approve or decline ([#1488](https://github.com/uplbtools/room-tba/issues/1488)) ([a33a145](https://github.com/uplbtools/room-tba/commit/a33a14514c77c2b453ae6d7cc039147ee1df9935))
* **account:** sign out of all devices ([#1450](https://github.com/uplbtools/room-tba/issues/1450)) ([37d1a6b](https://github.com/uplbtools/room-tba/commit/37d1a6b6f78c6da226ed70b998e052e7fea86af6))
* add data fetching for building id route ([29f60e8](https://github.com/uplbtools/room-tba/commit/29f60e853adf21351c5077d7f8128f5e9c81b76e))
* add methods and setters for MapStore ([ac3ca63](https://github.com/uplbtools/room-tba/commit/ac3ca637f4b2ca36471bf130c64141c67d6a05ea))
* add tailwindcss to project ([7b492ff](https://github.com/uplbtools/room-tba/commit/7b492ffd43f9973f5a8335b1b71530c0e7e36872))
* **add:** add a building from /map/add ([#1682](https://github.com/uplbtools/room-tba/issues/1682)) ([49a3ca9](https://github.com/uplbtools/room-tba/commit/49a3ca9aae348af70a059a6ad7aae9703a9f2eb9))
* **add:** add a dorm from /map/add ([#1686](https://github.com/uplbtools/room-tba/issues/1686)) ([7d01ea2](https://github.com/uplbtools/room-tba/commit/7d01ea265cb92261f766bc788c3f3b5986f733f5))
* **add:** add a room from /map/add ([#1688](https://github.com/uplbtools/room-tba/issues/1688)) ([9aa36cc](https://github.com/uplbtools/room-tba/commit/9aa36ccf22ac2159bbc60a0d1f76a09e0dedf3e6))
* **add:** add an event from /map/add ([#1691](https://github.com/uplbtools/room-tba/issues/1691)) ([be8e3a5](https://github.com/uplbtools/room-tba/commit/be8e3a5811a950e4fc615aeee821db4392f4f704))
* **add:** add an organization from /map/add ([#1687](https://github.com/uplbtools/room-tba/issues/1687)) ([f33e956](https://github.com/uplbtools/room-tba/commit/f33e956d7549babcfc491d8a0df541e379894e91))
* **add:** pick what to add from /map/add ([#1681](https://github.com/uplbtools/room-tba/issues/1681)) ([c7f6999](https://github.com/uplbtools/room-tba/commit/c7f6999da550bcebe810fb2cf4283c0caf576c64))
* **admin:** audit log for sign-ins, account changes and reviews ([#1448](https://github.com/uplbtools/room-tba/issues/1448)) ([08ad417](https://github.com/uplbtools/room-tba/commit/08ad41723016c2a8c2e3c5cbf6493d77b5f416eb))
* **admin:** audit log page ([#1491](https://github.com/uplbtools/room-tba/issues/1491)) ([6b9c3c2](https://github.com/uplbtools/room-tba/commit/6b9c3c22e2a595d8ae4199baf9137be99d4df42f))
* **admin:** invite staff by email ([#1487](https://github.com/uplbtools/room-tba/issues/1487)) ([fb5d9e9](https://github.com/uplbtools/room-tba/commit/fb5d9e9f195d140669908e6c70ed53b9ba9a2a11))
* **admin:** staff dashboard ([#1493](https://github.com/uplbtools/room-tba/issues/1493)) ([583cecd](https://github.com/uplbtools/room-tba/commit/583cecdadd1e620853c61f9d85e0df3ebee66ab4))
* **amis-planner:** link the embedded planner with GradeSim ([#1652](https://github.com/uplbtools/room-tba/issues/1652)) ([e2e2765](https://github.com/uplbtools/room-tba/commit/e2e2765ca3047d7820f59dcae9ded3e3760dcbad))
* **amis-planner:** plan with live AMIS classes sent by GradeSim ([#1654](https://github.com/uplbtools/room-tba/issues/1654)) ([e9a1cf0](https://github.com/uplbtools/room-tba/commit/e9a1cf06e9ad3c396172a3ff18be04894504f6e1))
* **announcements:** bar, dialog and menu entry on context ([#1465](https://github.com/uplbtools/room-tba/issues/1465)) ([1902b04](https://github.com/uplbtools/room-tba/commit/1902b047015d855fa5f2fd9d260969a952221696))
* **announcements:** show update notices in the bar ([#1649](https://github.com/uplbtools/room-tba/issues/1649)) ([fae62b9](https://github.com/uplbtools/room-tba/commit/fae62b90f94ba270a165c9eadee5341fa3a22998))
* **api:** add remaining data endpoints and harden error handling ([7cd9d4a](https://github.com/uplbtools/room-tba/commit/7cd9d4af3166669c6f9c45faf3ee9ea19db22731))
* **api:** add the public contributor leaderboard route ([#1672](https://github.com/uplbtools/room-tba/issues/1672)) ([6b58156](https://github.com/uplbtools/room-tba/commit/6b581562240a6d6e59de00e31f02363358851f8e))
* **api:** implement data endpoints and adopt Biome ([d817415](https://github.com/uplbtools/room-tba/commit/d8174152fb84ed8026ac136eee3ef7d485438aec))
* **api:** scaffold remaining API routes for the SvelteKit rewrite ([99af6fc](https://github.com/uplbtools/room-tba/commit/99af6fcb62b87f0a78f145cdd459b83ad4c8db99))
* **auth:** confirm an account's email before it's trusted ([#1428](https://github.com/uplbtools/room-tba/issues/1428)) ([ef007ce](https://github.com/uplbtools/room-tba/commit/ef007ce776697fa20775bf76549b20d2add71d4a))
* **auth:** reset password page and email sign-in links ([#1416](https://github.com/uplbtools/room-tba/issues/1416)) ([8dd9d5b](https://github.com/uplbtools/room-tba/commit/8dd9d5b852098f719531cf6d1f55d152dbbe1e11))
* **auth:** sign out other devices on password change, reset, role change and deactivation ([#1418](https://github.com/uplbtools/room-tba/issues/1418)) ([6c06a61](https://github.com/uplbtools/room-tba/commit/6c06a6144ccde39177c9131358678aaeb959cb42))
* **buildings:** list a building's rooms ([#1396](https://github.com/uplbtools/room-tba/issues/1396)) ([a26aca6](https://github.com/uplbtools/room-tba/commit/a26aca6a28310b9597ed81e484dc920460d565b4))
* **buildings:** the suggest edit form saves ([#1472](https://github.com/uplbtools/room-tba/issues/1472)) ([0994f28](https://github.com/uplbtools/room-tba/commit/0994f28f96bbd5277cc8c05a8f15a87f08cf685d))
* **calendar:** academic calendar at /map/calendar ([#1411](https://github.com/uplbtools/room-tba/issues/1411)) ([7494eea](https://github.com/uplbtools/room-tba/commit/7494eea6761a162eeb471348a97427d8c689e340))
* **calendar:** add the AY 2025-2026 registrar calendar ([#1641](https://github.com/uplbtools/room-tba/issues/1641)) ([179be3b](https://github.com/uplbtools/room-tba/commit/179be3b9543dd81eae46e31eaf4871cc61fc3302))
* **changelog:** /changelog page with current notes ([#1414](https://github.com/uplbtools/room-tba/issues/1414)) ([6859302](https://github.com/uplbtools/room-tba/commit/68593026bb2ed2766e01dbd94536f521cec4a534))
* **classes:** COM dates in the freshness note, phone schedule grid ([#1385](https://github.com/uplbtools/room-tba/issues/1385)) ([a1bf1c3](https://github.com/uplbtools/room-tba/commit/a1bf1c3b05bcde429a03affa0571fd451f167802)), closes [#799](https://github.com/uplbtools/room-tba/issues/799)
* **classes:** label roomless section types and guess rooms for TBA classes ([#1653](https://github.com/uplbtools/room-tba/issues/1653)) ([e32d248](https://github.com/uplbtools/room-tba/commit/e32d2487a95e1aad7c51087248e149287dbf5e11))
* **colleges:** suggest an edit on the college and division panels ([#1486](https://github.com/uplbtools/room-tba/issues/1486)) ([d76d23b](https://github.com/uplbtools/room-tba/commit/d76d23bd8e8f7e5e2ebacb2cb5cb74d73c03ab8d))
* **contributors:** toast when an approved edit earns points ([#1498](https://github.com/uplbtools/room-tba/issues/1498)) ([71326ac](https://github.com/uplbtools/room-tba/commit/71326ac4b95dca68eae9a3893dde62c5805a8451))
* create new component for handling result actions ([74a992d](https://github.com/uplbtools/room-tba/commit/74a992dad8e38c84b7e55a5594398643593a142f))
* **directions:** choose between the jeep trip and walking ([#1575](https://github.com/uplbtools/room-tba/issues/1575)) ([a18e692](https://github.com/uplbtools/room-tba/commit/a18e692ba8b7cd2b64103231ae8dacd3729f0f76))
* **directions:** plan a walk, ride, walk trip on a campus jeep ([#1574](https://github.com/uplbtools/room-tba/issues/1574)) ([cecf2f0](https://github.com/uplbtools/room-tba/commit/cecf2f06e0e3e469fdea7d12cb7f3e4906167abc))
* **directions:** walking directions at /map/directions ([#1545](https://github.com/uplbtools/room-tba/issues/1545)) ([d649e36](https://github.com/uplbtools/room-tba/commit/d649e36961c0170520a35f641b747f1c4a9c4e81))
* **editor:** add an event at a spot on the map ([#1683](https://github.com/uplbtools/room-tba/issues/1683)) ([c42ce42](https://github.com/uplbtools/room-tba/commit/c42ce42fa8e17f10cc7437eee9f634ca49dfa983))
* **editor:** drag pins to move them in map edit mode ([#1663](https://github.com/uplbtools/room-tba/issues/1663)) ([5692f79](https://github.com/uplbtools/room-tba/commit/5692f79fe9e1c7693bb5c202ba8485528668084b))
* **editor:** editor tools dialog opens from the app menu ([#1480](https://github.com/uplbtools/room-tba/issues/1480)) ([ed265fa](https://github.com/uplbtools/room-tba/commit/ed265fa1b009857b6f18961be04539e2d3872e1b))
* **editor:** map edit mode toggle for editors ([#1662](https://github.com/uplbtools/room-tba/issues/1662)) ([3bdea0c](https://github.com/uplbtools/room-tba/commit/3bdea0c3506c7a1dfe77aa5e3863ff11d4ab3e2d))
* **editor:** undo and redo pin moves ([#1680](https://github.com/uplbtools/room-tba/issues/1680)) ([d971164](https://github.com/uplbtools/room-tba/commit/d9711640fe86b795786aaad39ddbd36dfabac72d))
* **edit:** suggest edit forms for dorms, organizations and places ([#1474](https://github.com/uplbtools/room-tba/issues/1474)) ([2d1c94a](https://github.com/uplbtools/room-tba/commit/2d1c94a211de5d23c14f3625b3b9cd5fe71a1a08))
* **email:** unsubscribe link on the review digest ([#1431](https://github.com/uplbtools/room-tba/issues/1431)) ([31c7dc7](https://github.com/uplbtools/room-tba/commit/31c7dc729e0903e435bfce08536705fdfb98aaff))
* **entity:** public edit history ([#1492](https://github.com/uplbtools/room-tba/issues/1492)) ([36f03eb](https://github.com/uplbtools/room-tba/commit/36f03eb5948d6b8d6a9ca3b406c6784f677e9399))
* **events:** event pages on /map/events/[id] ([#1395](https://github.com/uplbtools/room-tba/issues/1395)) ([d72854d](https://github.com/uplbtools/room-tba/commit/d72854d455f9f9d7381f3ebe11db1864cc0a1f2a))
* **events:** suggest an edit on the event panel ([#1476](https://github.com/uplbtools/room-tba/issues/1476)) ([4434d9f](https://github.com/uplbtools/room-tba/commit/4434d9f4d29c1e2afde956df43744a57c3ac6074))
* **finals:** final exam schedule at /map/final-exams ([#1412](https://github.com/uplbtools/room-tba/issues/1412)) ([351f58e](https://github.com/uplbtools/room-tba/commit/351f58edef2bba0056a908f9cfe207cfb1f17836))
* **fork:** fork wizard page at /fork ([#1430](https://github.com/uplbtools/room-tba/issues/1430)) ([8001ed4](https://github.com/uplbtools/room-tba/commit/8001ed47476ccd54e3517efa33d005bfd533f356))
* **funding:** /donate and /sponsors pages ([#1415](https://github.com/uplbtools/room-tba/issues/1415)) ([39b6385](https://github.com/uplbtools/room-tba/commit/39b6385374c593b4b517e7ee53ee597e81909689))
* **images:** add building editor photo fields ([9ec173c](https://github.com/uplbtools/room-tba/commit/9ec173ce875f11bde679144796fae9dd590c1622))
* **images:** add contribution photo fields ([a9f5a57](https://github.com/uplbtools/room-tba/commit/a9f5a57bf4f25f3bd090045f2606d6584b671db5))
* **images:** add entity photo gallery core ([26a602e](https://github.com/uplbtools/room-tba/commit/26a602e56a98e2b8405609d17da319bbb28669a8))
* **images:** add offline photo cache helpers ([497a379](https://github.com/uplbtools/room-tba/commit/497a379684bce85ab11b24a602bf6ce7ad415923))
* **images:** add photo collection schema ([d8191c2](https://github.com/uplbtools/room-tba/commit/d8191c2718a94f8abbf7f811bd70daeff737b001))
* **images:** add photo upload controls ([8cf9d8c](https://github.com/uplbtools/room-tba/commit/8cf9d8cd9be5de41ed5b361599bf1befa6912d16))
* **images:** add reusable entity photo uploader ([79a8de4](https://github.com/uplbtools/room-tba/commit/79a8de49ed93f094c59aa36dbf10e81466f35501))
* **images:** finish sveltekit migration ([a5e7575](https://github.com/uplbtools/room-tba/commit/a5e75750622cddb9e71c6016a591a1c2522073ea))
* **images:** integrate attributed photo gallery ([959c852](https://github.com/uplbtools/room-tba/commit/959c852451cebe9e1b2e5cbdba4d79b8b508115e))
* **images:** normalize photo collections ([89d140f](https://github.com/uplbtools/room-tba/commit/89d140fddcff3b51f2985ad3dd0b37f59d579348))
* **images:** preview proposal photos ([4e059d0](https://github.com/uplbtools/room-tba/commit/4e059d0493a877e7c31b2a3e03fc54d0490b644e))
* **images:** publish photo proposals ([b48b002](https://github.com/uplbtools/room-tba/commit/b48b002e6670290e19e438218212a24f37f839d7))
* **images:** sync building and dorm photos offline ([f564a7f](https://github.com/uplbtools/room-tba/commit/f564a7feab469f1cdd6265c3ce524236bcecd126))
* **images:** sync room photos offline ([ad61986](https://github.com/uplbtools/room-tba/commit/ad619860bd77c8beb22b65969d863bbd89e60c99))
* **images:** validate attributed photo collections ([5330843](https://github.com/uplbtools/room-tba/commit/533084360b941ffb504246c19d91357c79c0c30d))
* **leaderboard:** contributor profiles ([#1489](https://github.com/uplbtools/room-tba/issues/1489)) ([b975dd3](https://github.com/uplbtools/room-tba/commit/b975dd34fe4edfcfb81a5a746cdc968e5e635362))
* **leaderboard:** points, period picker and your rank on the leaderboard ([#1473](https://github.com/uplbtools/room-tba/issues/1473)) ([63e6ff2](https://github.com/uplbtools/room-tba/commit/63e6ff2c7d020eb49004c6001b5c9d01cd120c29))
* **legal:** faq, privacy and terms pages ([#1405](https://github.com/uplbtools/room-tba/issues/1405)) ([713ba01](https://github.com/uplbtools/room-tba/commit/713ba014fc82c584151742eeb1fe29414dc18589))
* MANY SHIT HAPPENED ([6da962f](https://github.com/uplbtools/room-tba/commit/6da962ffe2acb9c0044ba9718b718bc098f8e1e9))
* **map:** add a place from /map/add ([#1543](https://github.com/uplbtools/room-tba/issues/1543)) ([96d6436](https://github.com/uplbtools/room-tba/commit/96d6436a262bba2ddbe2ce66e8f4892dd55c9d4b))
* **map:** Makiling trails at /map/trail with the Sipit Trail ([#1565](https://github.com/uplbtools/room-tba/issues/1565)) ([3e0914f](https://github.com/uplbtools/room-tba/commit/3e0914f473cde1e1f0383c62fdf8496d29fa6c82))
* **map:** show a school glyph on class building pins ([#1639](https://github.com/uplbtools/room-tba/issues/1639)) ([42a3319](https://github.com/uplbtools/room-tba/commit/42a3319d935fa678b90af8105d5947f5858f7e4f))
* **map:** street and satellite map type picker ([#1694](https://github.com/uplbtools/room-tba/issues/1694)) ([53946f4](https://github.com/uplbtools/room-tba/commit/53946f4365882af2344f428f47aa3df2f906c9c0))
* **menu:** coverage, changelog and landing modals open again ([#1403](https://github.com/uplbtools/room-tba/issues/1403)) ([94f5e6f](https://github.com/uplbtools/room-tba/commit/94f5e6fe2be8ac4186cf3ba09490cdd244e06059))
* **menu:** emergency hotlines dialog and campus wiki link ([#1466](https://github.com/uplbtools/room-tba/issues/1466)) ([89e14d0](https://github.com/uplbtools/room-tba/commit/89e14d008e6f6ab19108b50c3e022ae7a5225417))
* **menu:** jeepney routes and printable map links ([#1462](https://github.com/uplbtools/room-tba/issues/1462)) ([3d2baa1](https://github.com/uplbtools/room-tba/commit/3d2baa15c2e869dd93a57937e8e915b8caea4ccf))
* **menu:** send feedback from the app menu ([#1463](https://github.com/uplbtools/room-tba/issues/1463)) ([6bc81da](https://github.com/uplbtools/room-tba/commit/6bc81da8ca340a112e57271bc218f4db0e725716))
* **nav:** mount the top bar on desktop and the bottom nav on phones ([#1402](https://github.com/uplbtools/room-tba/issues/1402)) ([9ce8057](https://github.com/uplbtools/room-tba/commit/9ce8057b9c0f06e1b9c167bee56d6c94fc77c2ae))
* **notifications:** durable outbox with a cron retry ([#1449](https://github.com/uplbtools/room-tba/issues/1449)) ([1ef118a](https://github.com/uplbtools/room-tba/commit/1ef118a8f49500888d7174964f961dac3fa06a9f))
* **panels:** room and event panels use ResultActions ([#1397](https://github.com/uplbtools/room-tba/issues/1397)) ([d1bc217](https://github.com/uplbtools/room-tba/commit/d1bc217d372b4d6ec3097e7d1f5119148e2789f0))
* planner stores and course search on remote functions ([#1359](https://github.com/uplbtools/room-tba/issues/1359)) ([4f8dac8](https://github.com/uplbtools/room-tba/commit/4f8dac855bbbfa483233e0eff1d8007250a9576c))
* **planner:** calendar export with holidays, finals and Asia/Manila times ([#1556](https://github.com/uplbtools/room-tba/issues/1556)) ([86bf3de](https://github.com/uplbtools/room-tba/commit/86bf3dee281b63bc733af73e9462a4067fe5a6ce))
* **planner:** cut grid blocks at :15, :30 and :45 like the AMIS schedule ([#1624](https://github.com/uplbtools/room-tba/issues/1624)) ([9d5e408](https://github.com/uplbtools/room-tba/commit/9d5e4081e6c370f0eb42a89dccc2011a527cc44d))
* **planner:** embed the class planner in AMIS ([#1643](https://github.com/uplbtools/room-tba/issues/1643)) ([1ae821f](https://github.com/uplbtools/room-tba/commit/1ae821f38ef8d758a47b89587ddec4554536d232))
* **planner:** find conflict-free schedules for a list of courses ([#1561](https://github.com/uplbtools/room-tba/issues/1561)) ([9c85774](https://github.com/uplbtools/room-tba/commit/9c85774226204c86a11a2e287dd72a6fa755af18))
* **planner:** Find me a schedule panel ([#1564](https://github.com/uplbtools/room-tba/issues/1564)) ([462ffa6](https://github.com/uplbtools/room-tba/commit/462ffa6a72d1c033c2d77acc2ce7056a33b8e481))
* **planner:** manage a friends group ([#1674](https://github.com/uplbtools/room-tba/issues/1674)) ([cdac78a](https://github.com/uplbtools/room-tba/commit/cdac78ac0eafd0faf62d527fc43bcbeed03cdf99))
* **planner:** open the plan's courses in GradeSim ([#1557](https://github.com/uplbtools/room-tba/issues/1557)) ([4544831](https://github.com/uplbtools/room-tba/commit/4544831b3075f1c484e155f5697167601ddbab8a))
* **planner:** open the planner on the upcoming term ([#1642](https://github.com/uplbtools/room-tba/issues/1642)) ([b23a362](https://github.com/uplbtools/room-tba/commit/b23a3628e94f0a9563f0e9a87cc04497af17113e))
* **planner:** pick your program to see its courses ([#1559](https://github.com/uplbtools/room-tba/issues/1559)) ([c461617](https://github.com/uplbtools/room-tba/commit/c4616178a3ab99fb631ddc532fcaa33cd33e6482))
* **planner:** plan links can leave out the class type or the section ([#1554](https://github.com/uplbtools/room-tba/issues/1554)) ([cdd1427](https://github.com/uplbtools/room-tba/commit/cdd1427ae3d69c9cc410fe8f3a5f9390151e488b))
* **planner:** planner route at /map/planner on context ([#1364](https://github.com/uplbtools/room-tba/issues/1364)) ([639a4da](https://github.com/uplbtools/room-tba/commit/639a4daae1c2fc81a476dd9ea18c9fec7901342e))
* **planner:** port main's planner changes ([#1365](https://github.com/uplbtools/room-tba/issues/1365)) ([a50f607](https://github.com/uplbtools/room-tba/commit/a50f607b26b01f294ba7bd0dc77db7bbc4cc67ea))
* **planner:** port main's planner helpers and TermSelector ([#1366](https://github.com/uplbtools/room-tba/issues/1366)) ([ac7fa8a](https://github.com/uplbtools/room-tba/commit/ac7fa8a6929db4c3794a9df099a7ef4f2bab36cd)), closes [#799](https://github.com/uplbtools/room-tba/issues/799)
* **planner:** read-only friends group page ([#1669](https://github.com/uplbtools/room-tba/issues/1669)) ([7dd1ed9](https://github.com/uplbtools/room-tba/commit/7dd1ed9bd402887a77462ad47b5c8a2976d79104))
* **planner:** remote functions for friend groups ([#1665](https://github.com/uplbtools/room-tba/issues/1665)) ([da5a132](https://github.com/uplbtools/room-tba/commit/da5a1327303cd9dc7c5547d5665e73f4f3f3225c))
* **planner:** share a group schedule link and see when friends are free ([#1589](https://github.com/uplbtools/room-tba/issues/1589)) ([ec9e48f](https://github.com/uplbtools/room-tba/commit/ec9e48f6e040f06f4db68b978b51329e0e0afb0a))
* **planner:** share your plan with a friends group ([#1671](https://github.com/uplbtools/room-tba/issues/1671)) ([f70aa5a](https://github.com/uplbtools/room-tba/commit/f70aa5a714034fb41737d25c53e5dfc02ccaba85))
* **planner:** show instructor initials on class sections ([#1656](https://github.com/uplbtools/room-tba/issues/1656)) ([2b0c1f3](https://github.com/uplbtools/room-tba/commit/2b0c1f30b0efa20353565a9f69bec6155d96e2d4))
* **planner:** start and join a friends group ([#1670](https://github.com/uplbtools/room-tba/issues/1670)) ([2e0424c](https://github.com/uplbtools/room-tba/commit/2e0424ca5ad0545617e604078f5edcc5cb5dc0e0))
* **planner:** store friend groups on the server ([#1664](https://github.com/uplbtools/room-tba/issues/1664)) ([21e94b5](https://github.com/uplbtools/room-tba/commit/21e94b51735897946af5cbb22f3e88db6a9efa50))
* port main's follow mode to the my location button ([#1382](https://github.com/uplbtools/room-tba/issues/1382)) ([e7e7954](https://github.com/uplbtools/room-tba/commit/e7e795480dcc764d9b7bc21067be8b1b02000ea0))
* port main's heading cone on the location dot ([#1384](https://github.com/uplbtools/room-tba/issues/1384)) ([3703cdf](https://github.com/uplbtools/room-tba/commit/3703cdf750847ed43141f61f7d3ee1e631388835))
* port main's phone compass heading for follow mode ([#1383](https://github.com/uplbtools/room-tba/issues/1383)) ([0c218bd](https://github.com/uplbtools/room-tba/commit/0c218bd59c7405d8b66d31d3a8846c9126b9b75d))
* **proposals:** review class room suggestions ([#1655](https://github.com/uplbtools/room-tba/issues/1655)) ([78f6af0](https://github.com/uplbtools/room-tba/commit/78f6af0db8ec20351f6caa41feae76b7e5484bd7))
* **pwa:** add a service-worker kill switch and enable it ([f3abb77](https://github.com/uplbtools/room-tba/commit/f3abb77a9f22280af16203140c0acfa05e3a7032))
* reintroduce marker dimming for org, dorm, and place click ([ab27568](https://github.com/uplbtools/room-tba/commit/ab275680867c87e033babe8d3e2eb0bd3d56a98c))
* reintroduce remote functions for suggesting new entities ([092a1a6](https://github.com/uplbtools/room-tba/commit/092a1a661be2d2728a31d47704da202a288d14b9))
* reintroduce toast, change dev configs ([b14cfae](https://github.com/uplbtools/room-tba/commit/b14cfae37b3e7f03c21761810d5721dc20b905d9))
* **review:** suggested edits queue at /map/admin/suggestions ([#1471](https://github.com/uplbtools/room-tba/issues/1471)) ([27cc6e7](https://github.com/uplbtools/room-tba/commit/27cc6e76fc3d7fcec5b33b983131b3441435add2))
* **rooms:** add a description to rooms ([#1667](https://github.com/uplbtools/room-tba/issues/1667)) ([33454c8](https://github.com/uplbtools/room-tba/commit/33454c83a6271662e69d9ee23ab6ab067594eadf))
* **rooms:** group a building's rooms by institute ([#1528](https://github.com/uplbtools/room-tba/issues/1528)) ([c39f113](https://github.com/uplbtools/room-tba/commit/c39f1138e9c937e36a1f86d3b398d106b4c17df4))
* **rooms:** room pages on /map/rooms/[id] ([#1394](https://github.com/uplbtools/room-tba/issues/1394)) ([252086c](https://github.com/uplbtools/room-tba/commit/252086cb3c456b4552addb4c3b09885b5c5123ca))
* **rooms:** suggest an edit on the room panel ([#1475](https://github.com/uplbtools/room-tba/issues/1475)) ([eedf5f3](https://github.com/uplbtools/room-tba/commit/eedf5f3feb581a388ca2ee5651c543af71f951da))
* **routes:** error page for bad links ([#1458](https://github.com/uplbtools/room-tba/issues/1458)) ([13d944e](https://github.com/uplbtools/room-tba/commit/13d944e0af662f802187e55a0caf52a32a5e17f2))
* **routes:** scaffold (app) and (site)/new route groups ([c6b1f8f](https://github.com/uplbtools/room-tba/commit/c6b1f8f59df4f6b8881d8c47a7fe93887dc8e33a))
* **saved:** save places and list recently viewed ones ([#1468](https://github.com/uplbtools/room-tba/issues/1468)) ([f0ae3ef](https://github.com/uplbtools/room-tba/commit/f0ae3ef0dd4bb3554651bf3795d53b9597c82464))
* **search:** find Makiling trails and trail stops ([#1579](https://github.com/uplbtools/room-tba/issues/1579)) ([e51e057](https://github.com/uplbtools/room-tba/commit/e51e0573b7fa86c2ba639ea8818fe48734467876))
* **search:** match building and room nicknames from the aliases table ([#1494](https://github.com/uplbtools/room-tba/issues/1494)) ([b703446](https://github.com/uplbtools/room-tba/commit/b7034461c83c78ac9f3d88a8f08d4edbed790c60))
* **search:** suggest course sections in search ([#1693](https://github.com/uplbtools/room-tba/issues/1693)) ([5aa53bf](https://github.com/uplbtools/room-tba/commit/5aa53bffce7989b60a0841cdb480c9f8fd6c4055))
* **seo:** entity pages get their title, description and share card again ([#1409](https://github.com/uplbtools/room-tba/issues/1409)) ([d16d9ea](https://github.com/uplbtools/room-tba/commit/d16d9eae2380030afb4586482f5d9829628464bc))
* **style:** shared UPLB Tools tokens in the Tailwind theme ([#1479](https://github.com/uplbtools/room-tba/issues/1479)) ([01b9d44](https://github.com/uplbtools/room-tba/commit/01b9d44faed23651ba501f606ec3f74641410e41))
* **sveltekit:** add SEO entity routes under /map and finish runtime port ([769e389](https://github.com/uplbtools/room-tba/commit/769e389c10ba83874f296e1153e07e7ad88a6b40))
* **sveltekit:** port Astro runtime to SvelteKit and migrate tests to Vitest ([c095216](https://github.com/uplbtools/room-tba/commit/c095216166c9896d6ff5b6d0796a314eccccfdd0))
* **theme:** dark theme with a System, Light and Dark switch ([#1668](https://github.com/uplbtools/room-tba/issues/1668)) ([57183d1](https://github.com/uplbtools/room-tba/commit/57183d1f39446a5fa1b5a5d85bd67a3b0eb572ef))
* **today:** leave-by note between classes in different buildings ([#1560](https://github.com/uplbtools/room-tba/issues/1560)) ([c8ae500](https://github.com/uplbtools/room-tba/commit/c8ae50055ff8146738acd9d94c02a1c4a9002915))
* **today:** week agenda at /map/today ([#1413](https://github.com/uplbtools/room-tba/issues/1413)) ([f0cfbc2](https://github.com/uplbtools/room-tba/commit/f0cfbc2e3756422db99cfdb40ab6474ef3fe6d31))
* **trail:** share button on the trail and stop panels ([#1580](https://github.com/uplbtools/room-tba/issues/1580)) ([9c9e841](https://github.com/uplbtools/room-tba/commit/9c9e8411383b60df6269f7d30b1d3daf7e70bdc2))
* **transit:** DLTB Buendia bus boards at Carabao Park, Monday to Saturday ([#1555](https://github.com/uplbtools/room-tba/issues/1555)) ([bf5ce48](https://github.com/uplbtools/room-tba/commit/bf5ce48ca1e39047081547e39be89d127dff89be))
* **transit:** jeep is here reports and stop peaks API ([#1452](https://github.com/uplbtools/room-tba/issues/1452)) ([5daa8a1](https://github.com/uplbtools/room-tba/commit/5daa8a16eeb0cd71bd272131cd3d523755c0a21a))
* **transit:** link the printable jeepney sheet ([#1457](https://github.com/uplbtools/room-tba/issues/1457)) ([dbd6f1f](https://github.com/uplbtools/room-tba/commit/dbd6f1f34827093e45db2119c794d61fdbc9e895))
* **transit:** pick Kaliwa or Kanan in the route panel ([#1577](https://github.com/uplbtools/room-tba/issues/1577)) ([1e90762](https://github.com/uplbtools/room-tba/commit/1e907623e207cefe8c0d83597d1255142d7561c3))
* **transit:** printable jeepney sheet at /api/transit-map ([#1455](https://github.com/uplbtools/room-tba/issues/1455)) ([ab8e487](https://github.com/uplbtools/room-tba/commit/ab8e4875303adf0074fd0414bc034fb38e3cbdc1))
* **transit:** route list and route panel on the map ([#1453](https://github.com/uplbtools/room-tba/issues/1453)) ([94b35a0](https://github.com/uplbtools/room-tba/commit/94b35a0113657d1857f9950d4fee3205b1586bc7))
* **transit:** sheet renderer from main with signboards, poster and A3 ([#1558](https://github.com/uplbtools/room-tba/issues/1558)) ([ff03e01](https://github.com/uplbtools/room-tba/commit/ff03e019a1ebdddd09da679adb2a5cebd25c8853)), closes [#1427](https://github.com/uplbtools/room-tba/issues/1427) [#1437](https://github.com/uplbtools/room-tba/issues/1437) [#1459](https://github.com/uplbtools/room-tba/issues/1459) [#1470](https://github.com/uplbtools/room-tba/issues/1470) [#1510](https://github.com/uplbtools/room-tba/issues/1510)
* **transit:** show the latest jeep report in the route panel ([#1578](https://github.com/uplbtools/room-tba/issues/1578)) ([efb2d1e](https://github.com/uplbtools/room-tba/commit/efb2d1e493f9150c9943f658bb566f29778eedf4))
* **transit:** signboards, line codes and end boards in the route panel ([#1562](https://github.com/uplbtools/room-tba/issues/1562)) ([f795c14](https://github.com/uplbtools/room-tba/commit/f795c149b6bc974136346be4ddba3cbd100cefea))
* **transit:** stop page with jeep is here reports ([#1454](https://github.com/uplbtools/room-tba/issues/1454)) ([ac37098](https://github.com/uplbtools/room-tba/commit/ac370989309be8822342dcf4686cb37ee33a3825))
* **ui:** scale pressed buttons on touch screens ([#1566](https://github.com/uplbtools/room-tba/issues/1566)) ([72d8a4b](https://github.com/uplbtools/room-tba/commit/72d8a4b8fa1b793444d9b4db74578249acd8bdb6))
* **upload:** add shared image handler ([fb75ce1](https://github.com/uplbtools/room-tba/commit/fb75ce17daf83d9f4a444c3980a8711408496da2))
* **upload:** expose scoped upload routes ([4ee75a8](https://github.com/uplbtools/room-tba/commit/4ee75a8817f190636395df96d21c1a98277c1579))
* **wiki:** wiki pages ([#1464](https://github.com/uplbtools/room-tba/issues/1464)) ([ceb04ba](https://github.com/uplbtools/room-tba/commit/ceb04baef73e0b214ca60eff2b5b776c04d09cbf))

## [2.38.4](https://github.com/uplbtools/room-tba/compare/v2.38.3...v2.38.4) (2026-11-12)


### Bug Fixes

* **e2e:** trust 127.0.0.1 as the preview host ([#1357](https://github.com/uplbtools/room-tba/issues/1357)) ([e5e8b15](https://github.com/uplbtools/room-tba/commit/e5e8b156c3c5e3712ab29ab150bb48671fa070a4)), closes [#1312](https://github.com/uplbtools/room-tba/issues/1312)

## [2.38.3](https://github.com/uplbtools/room-tba/compare/v2.38.2...v2.38.3) (2026-11-01)


### Bug Fixes

* **deploy:** bump @astrojs/vercel past the rolldown runtime-import regression ([#1340](https://github.com/uplbtools/room-tba/issues/1340)) ([4e0fda9](https://github.com/uplbtools/room-tba/commit/4e0fda9b3190aa277dd547f56691242f6c83271e)), closes [withastro/astro#18328](https://github.com/withastro/astro/issues/18328) [withastro/astro#18339](https://github.com/withastro/astro/issues/18339) [#1336](https://github.com/uplbtools/room-tba/issues/1336) [#1338](https://github.com/uplbtools/room-tba/issues/1338)

## [2.38.2](https://github.com/uplbtools/room-tba/compare/v2.38.1...v2.38.2) (2026-11-01)


### Bug Fixes

* **deploy:** fetch rolldown's wasm32-wasi binding at build time ([#1338](https://github.com/uplbtools/room-tba/issues/1338)) ([1d6fc7a](https://github.com/uplbtools/room-tba/commit/1d6fc7ae2d69509347fd78b4c30e7335ec7b21b3)), closes [npm/cli#4828](https://github.com/npm/cli/issues/4828)

## [2.38.1](https://github.com/uplbtools/room-tba/compare/v2.38.0...v2.38.1) (2026-10-31)


### Bug Fixes

* **deploy:** include rolldown native binding in Vercel function bundle ([#1336](https://github.com/uplbtools/room-tba/issues/1336)) ([8e1e697](https://github.com/uplbtools/room-tba/commit/8e1e697ff3fa8109984c58987ea1b9b9b41b2b52))

# [2.38.0](https://github.com/uplbtools/room-tba/compare/v2.37.1...v2.38.0) (2026-10-08)


### Features

* round 2 complete (You tab, Layers, leaderboard, sign-in security, jeep reports, trail, wiki, place sheet) ([#1285](https://github.com/uplbtools/room-tba/issues/1285)) ([fef9830](https://github.com/uplbtools/room-tba/commit/fef9830e35d3d3dda69fb4470bd68410ce0daf8d))

## [2.37.1](https://github.com/uplbtools/room-tba/compare/v2.37.0...v2.37.1) (2026-10-08)


### Bug Fixes

* **auth:** password reset page renders on every request ([#1281](https://github.com/uplbtools/room-tba/issues/1281)) ([ca9f7c4](https://github.com/uplbtools/room-tba/commit/ca9f7c42440e611c22a18ccfe9921bb637e6596e))

# [2.37.0](https://github.com/uplbtools/room-tba/compare/v2.36.1...v2.37.0) (2026-10-08)


### Features

* work like Google Maps (Jakob's-law audit, 30 items) ([#1278](https://github.com/uplbtools/room-tba/issues/1278)) ([245ca28](https://github.com/uplbtools/room-tba/commit/245ca28e3679e35be1f43e24654a50e29fd5e9c3)), closes [#fff](https://github.com/uplbtools/room-tba/issues/fff) [#7b1113](https://github.com/uplbtools/room-tba/issues/7b1113)

## [2.36.1](https://github.com/uplbtools/room-tba/compare/v2.36.0...v2.36.1) (2026-10-07)


### Bug Fixes

* **print:** lay out town jeeps and buses as designed tiles ([#1272](https://github.com/uplbtools/room-tba/issues/1272)) ([17d960d](https://github.com/uplbtools/room-tba/commit/17d960d930400cbe6d7ee97852f7d9468ac46b7c))

# [2.36.0](https://github.com/uplbtools/room-tba/compare/v2.35.0...v2.36.0) (2026-10-07)


### Bug Fixes

* **3d:** mobile building viewer framing, contrast, labels, sheet and controls ([#1266](https://github.com/uplbtools/room-tba/issues/1266)) ([a569cf2](https://github.com/uplbtools/room-tba/commit/a569cf2b3776cc863697a13e2064ec0260be36e6))
* **menu:** feedback, hotlines, settings, offline maps, coverage, browse sheets, shortcuts ([#1270](https://github.com/uplbtools/room-tba/issues/1270)) ([fd5ea60](https://github.com/uplbtools/room-tba/commit/fd5ea60eb076512890cbd88239dc76ccb65662de))
* **menu:** mobile menu sheet, scrim, focus, one row style, Sign in, presence ([#1269](https://github.com/uplbtools/room-tba/issues/1269)) ([ef96bf4](https://github.com/uplbtools/room-tba/commit/ef96bf4907bbd80245ae22724578df2d34189f8e))
* **menu:** Today, Final exams, Academic calendar, Announcements, What's new, onboarding ([#1268](https://github.com/uplbtools/room-tba/issues/1268)) ([c4173ec](https://github.com/uplbtools/room-tba/commit/c4173ecab43b169e121a5b228455d0b09880ca88))
* **photos:** Google Street View leads the gallery; uploaded photo spheres go last ([#1262](https://github.com/uplbtools/room-tba/issues/1262)) ([fccc742](https://github.com/uplbtools/room-tba/commit/fccc742a93b163e24f7327f5acea88e28c2847b7))
* **planner:** mobile planner pass (header, tabs, sections, grid, conflicts) ([#1265](https://github.com/uplbtools/room-tba/issues/1265)) ([cddf6b2](https://github.com/uplbtools/room-tba/commit/cddf6b211e1070dbc81e41ad4cc519925116893a))
* **print:** wall-readable printable map ([#1264](https://github.com/uplbtools/room-tba/issues/1264)) ([fd8e294](https://github.com/uplbtools/room-tba/commit/fd8e29491ea09da4a3246bb19b4416857d795e29))


### Features

* **transit:** daily DLTB bus between UPLB and LRT Buendia ([#1267](https://github.com/uplbtools/room-tba/issues/1267)) ([f1d08ed](https://github.com/uplbtools/room-tba/commit/f1d08ed4da5defc168218a77e9c203e57b6a3457))

# [2.35.0](https://github.com/uplbtools/room-tba/compare/v2.34.1...v2.35.0) (2026-10-07)


### Bug Fixes

* **transit:** Forestry boards at its terminals; scale bar off the route ([#1259](https://github.com/uplbtools/room-tba/issues/1259)) ([7ecd302](https://github.com/uplbtools/room-tba/commit/7ecd3026072e7870e735d9513c7528fc157fd5ae))


### Features

* SNODLOB e-jeep loop, designed printable map, mobile pixel pass ([#1257](https://github.com/uplbtools/room-tba/issues/1257)) ([27c19e4](https://github.com/uplbtools/room-tba/commit/27c19e4e51dab2e3376c2fd3c6b0e10313ec2ad6))

## [2.34.1](https://github.com/uplbtools/room-tba/compare/v2.34.0...v2.34.1) (2026-10-07)


### Bug Fixes

* **transit:** verified fares only, Junction boarding, wall-ready printable map ([#1254](https://github.com/uplbtools/room-tba/issues/1254)) ([a33ec0f](https://github.com/uplbtools/room-tba/commit/a33ec0f99e34b4ae3d6b5aa7b8b190bd3fe83564)), closes [hi#contrast](https://github.com/hi/issues/contrast)

# [2.34.0](https://github.com/uplbtools/room-tba/compare/v2.33.0...v2.34.0) (2026-10-07)


### Bug Fixes

* **photos:** give the Oblation a photo ([#1249](https://github.com/uplbtools/room-tba/issues/1249)) ([e2dfa9c](https://github.com/uplbtools/room-tba/commit/e2dfa9cf5f51c15350fe6f430d9c7e47eb8d7eed))
* **transit:** a clear way to close a focused jeepney route ([#1244](https://github.com/uplbtools/room-tba/issues/1244)) ([4e4bad9](https://github.com/uplbtools/room-tba/commit/4e4bad921ca7298ccf3634ba7683d4a2ad116a0d))
* **transit:** Forestry dorm loop and terminal, UP Rural straight down the IPB road ([#1242](https://github.com/uplbtools/room-tba/issues/1242)) ([b0dcdf9](https://github.com/uplbtools/room-tba/commit/b0dcdf9537121dde52bee26f5e7f04288f431520))


### Features

* **map:** direction arrows after each jeepney stop ([#1238](https://github.com/uplbtools/room-tba/issues/1238)) ([f4d9a60](https://github.com/uplbtools/room-tba/commit/f4d9a6004c22ed40a6188d4ecf32de911389027a))
* mobile UI pass: transit off campus, directions with transfers, schedule, edit history, no white screen ([#1251](https://github.com/uplbtools/room-tba/issues/1251)) ([034e76b](https://github.com/uplbtools/room-tba/commit/034e76bc74a5c22b8319749adff44b2cbce2c0b7))


### Performance Improvements

* **3d:** do not wait on the local database before the first frame ([#1246](https://github.com/uplbtools/room-tba/issues/1246)) ([3b44a1a](https://github.com/uplbtools/room-tba/commit/3b44a1ac992c62394ab16ca439d93d20dd413fb8))

# [2.33.0](https://github.com/uplbtools/room-tba/compare/v2.32.0...v2.33.0) (2026-10-06)


### Bug Fixes

* **transit:** upper Forestry stops on the road, line through all 14 stops ([#1236](https://github.com/uplbtools/room-tba/issues/1236)) ([8207bef](https://github.com/uplbtools/room-tba/commit/8207befb62110155d22d59b7c2e2a454c6a10ddf))


### Features

* directions and a printable jeep map from any point ([#1234](https://github.com/uplbtools/room-tba/issues/1234)) ([252b693](https://github.com/uplbtools/room-tba/commit/252b6932ce45f62e3a947638837c6544724fe595)), closes [#1232](https://github.com/uplbtools/room-tba/issues/1232) [#1233](https://github.com/uplbtools/room-tba/issues/1233)

# [2.32.0](https://github.com/uplbtools/room-tba/compare/v2.31.1...v2.32.0) (2026-10-06)


### Bug Fixes

* **scripts:** route sync renumbers matched stops ([#1231](https://github.com/uplbtools/room-tba/issues/1231)) ([f8cc241](https://github.com/uplbtools/room-tba/commit/f8cc2416ae8399357aa6462dcd2a15888fddc19e))


### Features

* **transit:** 14-stop Forestry route, UP Rural route and route sync script ([#1229](https://github.com/uplbtools/room-tba/issues/1229)) ([9d29859](https://github.com/uplbtools/room-tba/commit/9d2985925e1b3e3b0d671164beeb926bb7acac45))

## [2.31.1](https://github.com/uplbtools/room-tba/compare/v2.31.0...v2.31.1) (2026-10-06)


### Bug Fixes

* **photos:** keep only Commons photos whose title names the place ([#1225](https://github.com/uplbtools/room-tba/issues/1225)) ([afb97b1](https://github.com/uplbtools/room-tba/commit/afb97b107c599551f406711fee3c45867a8abee1))

# [2.31.0](https://github.com/uplbtools/room-tba/compare/v2.30.2...v2.31.0) (2026-10-06)


### Bug Fixes

* **app-menu:** static presence dot, sign-in and presence on one row ([#1216](https://github.com/uplbtools/room-tba/issues/1216)) ([ae57a03](https://github.com/uplbtools/room-tba/commit/ae57a03fe7219119068372f6096705fc4c145ca4))
* **data:** parse single-spaced finals rows, merge zero-padded room codes ([#1215](https://github.com/uplbtools/room-tba/issues/1215)) ([c3c3289](https://github.com/uplbtools/room-tba/commit/c3c3289b49a9cc35b11221aca9fddff13c3180db))
* **planner:** allow two HK 12 activities; add Send feedback to the App menu ([#1213](https://github.com/uplbtools/room-tba/issues/1213)) ([733f1d6](https://github.com/uplbtools/room-tba/commit/733f1d6ed97643062941f49f58440be5445fa273))
* **pwa:** let precached chunks match requests carrying ?dpl= ([#1219](https://github.com/uplbtools/room-tba/issues/1219)) ([4f29c67](https://github.com/uplbtools/room-tba/commit/4f29c67e2c399b4dcc3e1f8bc4250fb8df264e10))
* **test:** harden component test mocks and decouple maintainer link for forks ([#1181](https://github.com/uplbtools/room-tba/issues/1181)) ([209979e](https://github.com/uplbtools/room-tba/commit/209979e43b04cbca3d2a566ecae32ae5381b4cae))
* **test:** use bun's pathIgnorePatterns key in bunfig ([10b4f8c](https://github.com/uplbtools/room-tba/commit/10b4f8c3c02b39e20a9573447ef799d2e34015fc))
* **transit-map:** clean printable map text and print the local date ([#1218](https://github.com/uplbtools/room-tba/issues/1218)) ([d09a99f](https://github.com/uplbtools/room-tba/commit/d09a99f3047bdd049720cd202f8a1a232484d2b6))


### Features

* **cards:** credit editors on entity cards and add public edit history ([#1217](https://github.com/uplbtools/room-tba/issues/1217)) ([41385cf](https://github.com/uplbtools/room-tba/commit/41385cf9a4433c0178ac8e4f85b30fa45caf500d))
* **photos:** Street View and Commons galleries for dorms, places and offices ([#1221](https://github.com/uplbtools/room-tba/issues/1221)) ([ac22c6f](https://github.com/uplbtools/room-tba/commit/ac22c6f1436998442ab8f7d472bc187624629771))
* **transit-map:** focus the printable map on the place it was opened from ([#1220](https://github.com/uplbtools/room-tba/issues/1220)) ([89b57b6](https://github.com/uplbtools/room-tba/commit/89b57b63d9f97f38ae91146e6527a41f045b704c))


### Performance Improvements

* **3d:** bundle OSM building footprints, fix Overpass fallback ([#1222](https://github.com/uplbtools/room-tba/issues/1222)) ([20a3f5b](https://github.com/uplbtools/room-tba/commit/20a3f5b6f3efa2a3b8e2cdb0605ba593ea210614))

## [2.30.2](https://github.com/uplbtools/room-tba/compare/v2.30.1...v2.30.2) (2026-10-05)


### Bug Fixes

* **boot:** clear a stale service-worker shell automatically, once ([ef30be9](https://github.com/uplbtools/room-tba/commit/ef30be96a839903eb01ab199570bcf7eea98e21f)), closes [#1168](https://github.com/uplbtools/room-tba/issues/1168)
* **map:** serve label glyphs from MapTiler, the old host is dead ([fe43eb2](https://github.com/uplbtools/room-tba/commit/fe43eb29bb0a0c61d468a22cfd7bcd753a10bff5)), closes [#1169](https://github.com/uplbtools/room-tba/issues/1169)

## [2.30.1](https://github.com/uplbtools/room-tba/compare/v2.30.0...v2.30.1) (2026-09-11)


### Bug Fixes

* **planner:** link compact recit sections like WX1R to their lecture ([8badbe2](https://github.com/uplbtools/room-tba/commit/8badbe22b40c8fb3a66b402760533a77f51b1b22)), closes [#799](https://github.com/uplbtools/room-tba/issues/799)

# [2.30.0](https://github.com/uplbtools/room-tba/compare/v2.29.7...v2.30.0) (2026-09-10)


### Bug Fixes

* **boot:** survive deploys, skew protection plus a complete precache ([#1150](https://github.com/uplbtools/room-tba/issues/1150)) ([f4d2670](https://github.com/uplbtools/room-tba/commit/f4d2670ffc2b4d6a7bb697bc2dbf597573f161d2))


### Features

* **menu:** remount the live presence counter in the App menu ([fb59f36](https://github.com/uplbtools/room-tba/commit/fb59f3664c635c1dfc8c9a30a858b22aba8e67aa))

## [2.29.7](https://github.com/uplbtools/room-tba/compare/v2.29.6...v2.29.7) (2026-09-08)


### Bug Fixes

* **pwa:** stop content pages from precaching the whole app ([#1153](https://github.com/uplbtools/room-tba/issues/1153)) ([977a589](https://github.com/uplbtools/room-tba/commit/977a58966cc1936a3b2695c71bc3758719bef7f5))

## [2.29.6](https://github.com/uplbtools/room-tba/compare/v2.29.5...v2.29.6) (2026-09-08)


### Bug Fixes

* **proposals:** write an approved room to the local cache ([#1157](https://github.com/uplbtools/room-tba/issues/1157)) ([b0276fe](https://github.com/uplbtools/room-tba/commit/b0276fe4f5042b8d3f1742e60915824d47c0e940)), closes [#1154](https://github.com/uplbtools/room-tba/issues/1154)

## [2.29.5](https://github.com/uplbtools/room-tba/compare/v2.29.4...v2.29.5) (2026-09-08)


### Bug Fixes

* **proposals:** refresh the open room panel after an approve ([#1154](https://github.com/uplbtools/room-tba/issues/1154)) ([4bedbf7](https://github.com/uplbtools/room-tba/commit/4bedbf756b03cf5492dd6c355f4b32c0a21b23be)), closes [#895](https://github.com/uplbtools/room-tba/issues/895)

## [2.29.4](https://github.com/uplbtools/room-tba/compare/v2.29.3...v2.29.4) (2026-09-08)

### Bug Fixes

- **browse+e2e:** browsing away closes the jeepney stop panel, spec label drift ([ef148e9](https://github.com/uplbtools/room-tba/commit/ef148e960a84c114306052a4aba736cf65a38002))
- **e2e+chrome:** revive the suite after the Aug chrome redesign ([78a5adf](https://github.com/uplbtools/room-tba/commit/78a5adfa0ee18c701c090fda269da921b8710d19)), closes [#839](https://github.com/uplbtools/room-tba/issues/839)
- **sheet+e2e:** let taps toggle disclosures inside the bottom sheet ([78e1d87](https://github.com/uplbtools/room-tba/commit/78e1d87060fb2266502bdfa89699dc6d09bbc467))
- **sheet+map+e2e:** handle taps toggle the sheet, keyless boot stops throwing ([81650a7](https://github.com/uplbtools/room-tba/commit/81650a794dcd3bb529c93d5561d90935a03cb290))

## [2.29.3](https://github.com/uplbtools/room-tba/compare/v2.29.2...v2.29.3) (2026-09-07)

### Bug Fixes

- **boot:** fatal signals only for our own chunks, grace period before the card ([0a78e77](https://github.com/uplbtools/room-tba/commit/0a78e77ecdcd00a6416c29acd34a6f78283e3ebb))

## [2.29.2](https://github.com/uplbtools/room-tba/compare/v2.29.1...v2.29.2) (2026-09-07)

### Bug Fixes

- **boot:** self-healing watchdog and honest error card ([fd1f47a](https://github.com/uplbtools/room-tba/commit/fd1f47ad692208da723493946f8a3fbc923a75aa))

## [2.29.1](https://github.com/uplbtools/room-tba/compare/v2.29.0...v2.29.1) (2026-09-07)

### Bug Fixes

- **pwa:** prompt-mode service worker updates so deploys stop breaking cached visitors ([b20915e](https://github.com/uplbtools/room-tba/commit/b20915ec22fd021f7439e6cc8483c81112457794))

# [2.29.0](https://github.com/uplbtools/room-tba/compare/v2.28.0...v2.29.0) (2026-08-31)

### Bug Fixes

- **transparency:** ad note mentions campus forks as the reach goal ([d25248b](https://github.com/uplbtools/room-tba/commit/d25248b2b7fc80fef9c856c0e6a161c20bff72c3))
- **transparency:** flatten the ad note ([782be03](https://github.com/uplbtools/room-tba/commit/782be03d1afe36d394a404206dbf90906a29be50))
- **transparency:** link the campus forks, BulSU to its live site ([985bef1](https://github.com/uplbtools/room-tba/commit/985bef1cb706ef875e05f00f4f143b43012fbc5c))
- **transparency:** no sponsors this period, correct the lede ([38cdf4e](https://github.com/uplbtools/room-tba/commit/38cdf4edc7b4de025e010f18f245b5126dd09810))
- **transparency:** note the Vercel invoice is an enlistment peak, not the baseline ([3c35d0a](https://github.com/uplbtools/room-tba/commit/3c35d0a404e36c4a49ab788e0a70bfd8c53597d0))
- **transparency:** show Meta ads VAT split ([87fbb8d](https://github.com/uplbtools/room-tba/commit/87fbb8d5bfde387136d7dbeb21dccafa25d85318))
- **transparency:** show the BulSU live URL as visible text ([d13afed](https://github.com/uplbtools/room-tba/commit/d13afed5298f2972a5023b1fffffd04c5be1ae1c))

### Features

- **donate+transparency:** anonymity note on donate, grant applications in updates ([041a8b8](https://github.com/uplbtools/room-tba/commit/041a8b848975c33a3fa0d1e65cbffdf376d2c705))
- **transparency:** ad campaign metrics from the Ads Manager report ([49d3dd5](https://github.com/uplbtools/room-tba/commit/49d3dd53535dff9bb5f89a4796152e64f033200e))
- **transparency:** AMIS data-cleaning update ([68722ec](https://github.com/uplbtools/room-tba/commit/68722ecd1d48078484fc3e0eb2b44b71981dc28a))
- **transparency:** community showcases in updates ([2ce0132](https://github.com/uplbtools/room-tba/commit/2ce0132491e6b384139eefe79508036831c738ee))
- **transparency:** group ledgers by month paid ([60fb98e](https://github.com/uplbtools/room-tba/commit/60fb98e41b0b9755fe2358eb2385f18e7495e490))
- **transparency:** inline SVG charts for traffic, donations, and the Vercel peak ([fdd09dc](https://github.com/uplbtools/room-tba/commit/fdd09dcdbe6ad686e9e0f37a156c7e1d052aecef))

# [2.28.0](https://github.com/uplbtools/room-tba/compare/v2.27.0...v2.28.0) (2026-08-31)

### Features

- **transparency:** note ad-window traffic and donation numbers ([74ce451](https://github.com/uplbtools/room-tba/commit/74ce45183ed3080a1a8e4d9984825f66fb712295))

# [2.27.0](https://github.com/uplbtools/room-tba/compare/v2.26.0...v2.27.0) (2026-08-31)

### Features

- **transparency:** liabilities section with maintainer balance and waiver ([346eda2](https://github.com/uplbtools/room-tba/commit/346eda2483bc40f82a322b115a7e44e5f7f2786f))

# [2.26.0](https://github.com/uplbtools/room-tba/compare/v2.25.0...v2.26.0) (2026-08-31)

### Features

- **transparency:** recurrence tags, recurring-first order, Vercel breakdown as sub-lines ([65bc687](https://github.com/uplbtools/room-tba/commit/65bc68721964db80dc1e936af1f4dcb9ef94088d))

# [2.25.0](https://github.com/uplbtools/room-tba/compare/v2.24.0...v2.25.0) (2026-08-31)

### Features

- **transparency:** state that future donations reimburse the shortfall first ([9ebae5c](https://github.com/uplbtools/room-tba/commit/9ebae5cb32992a3b38ff0218cd8793d3668afbc9))

# [2.24.0](https://github.com/uplbtools/room-tba/compare/v2.23.1...v2.24.0) (2026-08-31)

### Features

- **transparency:** add Meta ads spend with redacted billing report ([0bb6120](https://github.com/uplbtools/room-tba/commit/0bb61208c5550f08c5586d1edebf0773e0c5d611))

## [2.23.1](https://github.com/uplbtools/room-tba/compare/v2.23.0...v2.23.1) (2026-08-31)

### Bug Fixes

- **transparency:** first report covers July to August 2026 ([a4d5361](https://github.com/uplbtools/room-tba/commit/a4d536177ecc4b66b24851eca288d7ce88c21eda))

# [2.23.0](https://github.com/uplbtools/room-tba/compare/v2.22.0...v2.23.0) (2026-08-31)

### Features

- **transparency:** add August Vercel platform invoice with line-item breakdown ([9c33fdf](https://github.com/uplbtools/room-tba/commit/9c33fdfa1f67a2592a3861dee2ecc460a3938962))

# [2.22.0](https://github.com/uplbtools/room-tba/compare/v2.21.7...v2.22.0) (2026-08-30)

### Bug Fixes

- **ci:** format copy-maplibre-worker.ts (biome ci was red) ([e2eebb7](https://github.com/uplbtools/room-tba/commit/e2eebb7847727193464cde921dfe30b33283f2a5))
- **ci:** format package.json (biome ci was red) ([1ef75b8](https://github.com/uplbtools/room-tba/commit/1ef75b8719d9bd1b4ebb6f0ddba0a15e32f322f4))
- **ci:** format package.json and copy-maplibre-worker.ts (biome ci was red) ([cf8cffc](https://github.com/uplbtools/room-tba/commit/cf8cffc131161ce95b36ff1180d56458748e9a35))
- **pwa:** add /transparency to the SW navigation denylist ([5e1ddb8](https://github.com/uplbtools/room-tba/commit/5e1ddb815eb3301df08758ca3164611b066c43c7)), closes [#planner](https://github.com/uplbtools/room-tba/issues/planner)
- **transparency:** correct USD to PHP conversions to ~62/USD ([1a54adb](https://github.com/uplbtools/room-tba/commit/1a54adb96471f3fd3afe8e8ce5adf9268dea1dc0))
- **transparency:** drop colons and semicolons from page prose ([37740ba](https://github.com/uplbtools/room-tba/commit/37740bae9edb83056714bf2039895a1220cb382e))
- **transparency:** peso-first amounts without interpuncts, drop receipt promise line ([9718e85](https://github.com/uplbtools/room-tba/commit/9718e85485ba5168f1bb578c876ccb4886a8377e))
- **transparency:** plain ledger rewrite with redacted receipts ([44c9f0b](https://github.com/uplbtools/room-tba/commit/44c9f0ba01721d00acee53c3a013822971f4b4fc))
- **transparency:** plain Notes heading ([bbe3491](https://github.com/uplbtools/room-tba/commit/bbe3491fa78f3081bec30bfd41589e7bd504cca6))

### Features

- **pages:** monthly transparency report at /transparency ([d4f086a](https://github.com/uplbtools/room-tba/commit/d4f086a9d54867f0fea87995c7c4d9226957a64a))
- **wiki:** add transparency reports page with August 2026 ledger ([a637345](https://github.com/uplbtools/room-tba/commit/a637345d13579323e5524aa9afea76b889da6006))
- **wiki:** list transparency reports page ([e199eba](https://github.com/uplbtools/room-tba/commit/e199ebaec83febd255758f9f5da71e8096ec4e86))

## [2.21.7](https://github.com/uplbtools/room-tba/compare/v2.21.6...v2.21.7) (2026-08-26)

### Bug Fixes

- **transit+chrome:** real fares in the PDF, collision-safe here-label, unified nav icons ([4e80c50](https://github.com/uplbtools/room-tba/commit/4e80c50c0d35c85d02a9b558c1ff192f91fad114))

## [2.21.6](https://github.com/uplbtools/room-tba/compare/v2.21.5...v2.21.6) (2026-08-26)

### Bug Fixes

- **map-chrome:** gap between the tools FAB and the controls stack on mobile ([50118b7](https://github.com/uplbtools/room-tba/commit/50118b7a6f09566cac6431cb43ac4df58fd29e80))

## [2.21.5](https://github.com/uplbtools/room-tba/compare/v2.21.4...v2.21.5) (2026-08-26)

### Bug Fixes

- **transit:** match here= place names ignoring parenthetical suffixes ([af6617e](https://github.com/uplbtools/room-tba/commit/af6617ef92d3c9f82c8a3d7d8d8e783e36975760))

## [2.21.4](https://github.com/uplbtools/room-tba/compare/v2.21.3...v2.21.4) (2026-08-26)

### Bug Fixes

- **map:** serve maplibre's worker at its own fallback path ([c917aed](https://github.com/uplbtools/room-tba/commit/c917aedc025d7c2f09f4ae2a05f8bd31e0c0c38d))

## [2.21.3](https://github.com/uplbtools/room-tba/compare/v2.21.2...v2.21.3) (2026-08-25)

### Bug Fixes

- **map:** set the maplibre worker URL at app boot, not component scope ([03fed5c](https://github.com/uplbtools/room-tba/commit/03fed5cbf23e90d6b8a84d58904da312d7c4447c))

## [2.21.2](https://github.com/uplbtools/room-tba/compare/v2.21.1...v2.21.2) (2026-08-25)

### Bug Fixes

- **map-chrome:** drop the duplicate Close button on mobile panels ([e687f93](https://github.com/uplbtools/room-tba/commit/e687f933652d2edd6461a71f9f6784d4a7495770))
- **map:** dedupe maplibre-gl so setWorkerUrl reaches the map's copy ([f38aa01](https://github.com/uplbtools/room-tba/commit/f38aa01a52e814fababd0fae47c53087f28c7430)), closes [#1039](https://github.com/uplbtools/room-tba/issues/1039)

## [2.21.1](https://github.com/uplbtools/room-tba/compare/v2.21.0...v2.21.1) (2026-08-24)

### Bug Fixes

- **transit:** survive live route data — WinAnsi sanitizing and campus framing ([d39d779](https://github.com/uplbtools/room-tba/commit/d39d779439bee59df9fee3ff1cb3c51282931073))

# [2.21.0](https://github.com/uplbtools/room-tba/compare/v2.20.1...v2.21.0) (2026-08-24)

### Bug Fixes

- two crashing identifiers, and a CI gate that would have caught them ([2161948](https://github.com/uplbtools/room-tba/commit/2161948b16305dda5b048f8859919ef147fb39dc))

### Features

- **data:** make seed-uplb-directory atomic, audited, and reversible ([67c1d2f](https://github.com/uplbtools/room-tba/commit/67c1d2fa42c772a69b817ef64ede654c0f8e17c5))
- **map-chrome:** swap Final Exams for Today in the mobile bottom bar ([9196e21](https://github.com/uplbtools/room-tba/commit/9196e21c3f01c172708bde09a991e080c2ad2345))
- **transit:** printable PDF map with a You-are-here marker ([884db56](https://github.com/uplbtools/room-tba/commit/884db56833ac172d48bab66cb7f7de8472cea467))

## [2.20.1](https://github.com/uplbtools/room-tba/compare/v2.20.0...v2.20.1) (2026-08-15)

### Bug Fixes

- **map:** import map view store ([973fc24](https://github.com/uplbtools/room-tba/commit/973fc24b84e66a0644c582f5424cbbd973ac8a34))

# [2.20.0](https://github.com/uplbtools/room-tba/compare/v2.19.3...v2.20.0) (2026-08-13)

### Bug Fixes

- **planner:** auto-load more sections on scroll; count courses in the note ([71bb91a](https://github.com/uplbtools/room-tba/commit/71bb91a6ce0b60d2af225e13745164dcf463a721))

### Features

- **map:** camera debug mode via right-click menu ([#964](https://github.com/uplbtools/room-tba/issues/964)) ([405afa9](https://github.com/uplbtools/room-tba/commit/405afa9c136557f8ac9a2181507617d61db8a44c))

## [2.19.3](https://github.com/uplbtools/room-tba/compare/v2.19.2...v2.19.3) (2026-08-13)

### Bug Fixes

- **map:** measure-route legibility, mode-aware snapping, visible route line ([a7893ad](https://github.com/uplbtools/room-tba/commit/a7893aded2dc8f371e613d62557f3b051d8ea6ec))

## [2.19.2](https://github.com/uplbtools/room-tba/compare/v2.19.1...v2.19.2) (2026-08-13)

### Bug Fixes

- **map-chrome:** keep the map tools panel within the viewport ([37f2579](https://github.com/uplbtools/room-tba/commit/37f2579ef7cac64d54021a5d39c9ca7cd846937c))
- **map:** restore vector basemap on MapLibre 6 (?worker&url) ([13e7cbc](https://github.com/uplbtools/room-tba/commit/13e7cbc8c5bd88e8793146fac6c8c97e72063555)), closes [#1003](https://github.com/uplbtools/room-tba/issues/1003)

## [2.19.1](https://github.com/uplbtools/room-tba/compare/v2.19.0...v2.19.1) (2026-08-12)

### Bug Fixes

- **chrome:** size app menu rows with border-box ([d9903b9](https://github.com/uplbtools/room-tba/commit/d9903b951131a09514c28fba3ac0e7645ada40f0))
- **finals:** repair empty-state copy ([021469b](https://github.com/uplbtools/room-tba/commit/021469b9928479b89608baf6e89bdd1134e4804d))
- **modal:** paint dialogs immediately and let Escape close them ([1dc638c](https://github.com/uplbtools/room-tba/commit/1dc638cb3d19d03273fa1173d79c905129def1be))
- **onboarding:** show the welcome modal once, and while data loads ([e54101a](https://github.com/uplbtools/room-tba/commit/e54101a2c861a651ed99cab9cf162bb482223a51))
- **planner:** make the course and section list scrollable ([33e7e25](https://github.com/uplbtools/room-tba/commit/33e7e25915da03bb84b70fc4c3022500aff12874))
- **search:** rank exact and word-start matches above substrings ([11264ea](https://github.com/uplbtools/room-tba/commit/11264ea86d6d3ef615f13eb665fcd099098e4397))

### Performance Improvements

- **bootstrap:** paint returning visits from a JSON snapshot ([4c38c13](https://github.com/uplbtools/room-tba/commit/4c38c13953d1f7e046df8ebee399a420421a9395))

# [2.19.0](https://github.com/uplbtools/room-tba/compare/v2.18.2...v2.19.0) (2026-08-11)

### Features

- **map:** add Wayback imagery ([#967](https://github.com/uplbtools/room-tba/issues/967)) ([#1012](https://github.com/uplbtools/room-tba/issues/1012)) ([d25a32b](https://github.com/uplbtools/room-tba/commit/d25a32b18fcb5351ab4642b2e5bd5eee94fdf930))

## [2.18.2](https://github.com/uplbtools/room-tba/compare/v2.18.1...v2.18.2) (2026-08-11)

### Bug Fixes

- **map:** add external campus markers ([#1008](https://github.com/uplbtools/room-tba/issues/1008)) ([d22c6b9](https://github.com/uplbtools/room-tba/commit/d22c6b99dcffd7594d4158fcb33b4530bea385ef))

## [2.18.1](https://github.com/uplbtools/room-tba/compare/v2.18.0...v2.18.1) (2026-08-11)

### Bug Fixes

- **dorms:** show full photos ([#988](https://github.com/uplbtools/room-tba/issues/988)) ([0cdb251](https://github.com/uplbtools/room-tba/commit/0cdb251f7a1c3736438d22fd9f39f495ce3077c8))
- **map:** rebase satellite controls ([#1000](https://github.com/uplbtools/room-tba/issues/1000)) ([34d5d9a](https://github.com/uplbtools/room-tba/commit/34d5d9a17ac1cdba19ccaf8e92b94c33709e96ce))
- **maps:** prefer named place links ([#990](https://github.com/uplbtools/room-tba/issues/990)) ([11afc49](https://github.com/uplbtools/room-tba/commit/11afc498dcd78dadc5f5c7cb2b9627a5189ec81b))
- **rooms:** consolidate approved room aliases ([#986](https://github.com/uplbtools/room-tba/issues/986)) ([fe14c1a](https://github.com/uplbtools/room-tba/commit/fe14c1a0e559f61ba58595a7637affa2712e543b))

# [2.18.0](https://github.com/uplbtools/room-tba/compare/v2.17.0...v2.18.0) (2026-08-11)

### Bug Fixes

- **campus:** restore live browse coverage and audited links ([#998](https://github.com/uplbtools/room-tba/issues/998)) ([a02685e](https://github.com/uplbtools/room-tba/commit/a02685ecf44a5e90c6a595fa2a8e2af312bcbc29))
- **map:** commit external campus footprints GeoJSON ([006d5ee](https://github.com/uplbtools/room-tba/commit/006d5ee100d215df75cac2537f2129df5e770cd1)), closes [#991](https://github.com/uplbtools/room-tba/issues/991)
- **map:** define missing external campuses layer helper ([386b827](https://github.com/uplbtools/room-tba/commit/386b8278e75f1751b79e60d3fd39fb974bb32db2)), closes [#991](https://github.com/uplbtools/room-tba/issues/991)

### Features

- **safety:** add offline hotlines and curfew guide (refs [#995](https://github.com/uplbtools/room-tba/issues/995), [#996](https://github.com/uplbtools/room-tba/issues/996)) ([#997](https://github.com/uplbtools/room-tba/issues/997)) ([ec36b34](https://github.com/uplbtools/room-tba/commit/ec36b341c7c0123c5aad886bd34da58f4c6709b2))

### Performance Improvements

- **api:** edge-cache public campus read routes ([#994](https://github.com/uplbtools/room-tba/issues/994)) ([3eb4071](https://github.com/uplbtools/room-tba/commit/3eb407194bbe3bfa09830611b1771c20a947f531))

# [2.14.0](https://github.com/uplbtools/room-tba/compare/v2.13.4...v2.14.0) (2026-08-06)

### Features

- **street-view:** scaffold Street View lookup and a coverage audit ([#961](https://github.com/uplbtools/room-tba/issues/961)) ([2efb490](https://github.com/uplbtools/room-tba/commit/2efb490053eadb0d62a0e4d53fa75f488f275ab0))

## [2.13.4](https://github.com/uplbtools/room-tba/compare/v2.13.3...v2.13.4) (2026-08-05)

### Bug Fixes

- **chrome:** restore the App menu and pin the desktop top bar flush ([#952](https://github.com/uplbtools/room-tba/issues/952)) ([df4e2af](https://github.com/uplbtools/room-tba/commit/df4e2affc11a7062652a5f8e6652b2857e1a6670)), closes [#931](https://github.com/uplbtools/room-tba/issues/931) [#910](https://github.com/uplbtools/room-tba/issues/910) [#911](https://github.com/uplbtools/room-tba/issues/911) [#916](https://github.com/uplbtools/room-tba/issues/916) [#918](https://github.com/uplbtools/room-tba/issues/918) [#920](https://github.com/uplbtools/room-tba/issues/920) [#921](https://github.com/uplbtools/room-tba/issues/921) [#923](https://github.com/uplbtools/room-tba/issues/923) [#927](https://github.com/uplbtools/room-tba/issues/927) [#927](https://github.com/uplbtools/room-tba/issues/927) [#890](https://github.com/uplbtools/room-tba/issues/890) [#944](https://github.com/uplbtools/room-tba/issues/944) [#905](https://github.com/uplbtools/room-tba/issues/905) [#935](https://github.com/uplbtools/room-tba/issues/935) [#937](https://github.com/uplbtools/room-tba/issues/937) [#942](https://github.com/uplbtools/room-tba/issues/942) [#940](https://github.com/uplbtools/room-tba/issues/940) [#943](https://github.com/uplbtools/room-tba/issues/943) [#931](https://github.com/uplbtools/room-tba/issues/931) [#936](https://github.com/uplbtools/room-tba/issues/936) [#938](https://github.com/uplbtools/room-tba/issues/938) [#939](https://github.com/uplbtools/room-tba/issues/939) [#941](https://github.com/uplbtools/room-tba/issues/941) [#933](https://github.com/uplbtools/room-tba/issues/933) [#934](https://github.com/uplbtools/room-tba/issues/934) [#934](https://github.com/uplbtools/room-tba/issues/934) [#931](https://github.com/uplbtools/room-tba/issues/931) [#931](https://github.com/uplbtools/room-tba/issues/931) [#946](https://github.com/uplbtools/room-tba/issues/946) [#948](https://github.com/uplbtools/room-tba/issues/948) [#942](https://github.com/uplbtools/room-tba/issues/942) [#942](https://github.com/uplbtools/room-tba/issues/942) [#942](https://github.com/uplbtools/room-tba/issues/942) [#951](https://github.com/uplbtools/room-tba/issues/951) [#893](https://github.com/uplbtools/room-tba/issues/893)
- **map:** surface poor GPS accuracy for locate-me ([48e3c1e](https://github.com/uplbtools/room-tba/commit/48e3c1e154704904be885c5c82a4682f0342670f))

## [2.13.3](https://github.com/uplbtools/room-tba/compare/v2.13.2...v2.13.3) (2026-08-05)

### Bug Fixes

- **nav:** actually give the browse chips a 44px target on mobile ([#948](https://github.com/uplbtools/room-tba/issues/948)) ([9e85d42](https://github.com/uplbtools/room-tba/commit/9e85d42b169526475303a5f9ecd65b40b0cd5ffd)), closes [#942](https://github.com/uplbtools/room-tba/issues/942) [#942](https://github.com/uplbtools/room-tba/issues/942) [#942](https://github.com/uplbtools/room-tba/issues/942)

## [2.13.2](https://github.com/uplbtools/room-tba/compare/v2.13.1...v2.13.2) (2026-08-05)

### Bug Fixes

- **nav:** give browse chips a 44px touch target on mobile ([#942](https://github.com/uplbtools/room-tba/issues/942)) ([f743602](https://github.com/uplbtools/room-tba/commit/f743602575d8fab67e1e7a3b4a72e3fae0b5dfde)), closes [#940](https://github.com/uplbtools/room-tba/issues/940)

## [2.13.1](https://github.com/uplbtools/room-tba/compare/v2.13.0...v2.13.1) (2026-08-05)

### Bug Fixes

- **e2e:** unbreak main after the redesign removed the bottom chrome ([#944](https://github.com/uplbtools/room-tba/issues/944)) ([6adc606](https://github.com/uplbtools/room-tba/commit/6adc606e3e4b1c8a09427d3b25c3c22a6fff09fa)), closes [#905](https://github.com/uplbtools/room-tba/issues/905) [#935](https://github.com/uplbtools/room-tba/issues/935) [#937](https://github.com/uplbtools/room-tba/issues/937)

# [2.13.0](https://github.com/uplbtools/room-tba/compare/v2.12.3...v2.13.0) (2026-08-04)

### Bug Fixes

- **3d:** declutter room labels and make the 3D viewer usable on phones ([#801](https://github.com/uplbtools/room-tba/issues/801)) ([38de07c](https://github.com/uplbtools/room-tba/commit/38de07c1c6658f174231d54c9d78e7b7c15ac652)), closes [#879](https://github.com/uplbtools/room-tba/issues/879) [#887](https://github.com/uplbtools/room-tba/issues/887) [#888](https://github.com/uplbtools/room-tba/issues/888)
- **landing:** rebalance the welcome modal on mobile ([#894](https://github.com/uplbtools/room-tba/issues/894)) ([87c9aab](https://github.com/uplbtools/room-tba/commit/87c9aab6661faa33845650e4c72a86d00bb4e35b))
- **map:** draw transit routes along real roads, not straight lines ([#802](https://github.com/uplbtools/room-tba/issues/802)) ([8b7bedd](https://github.com/uplbtools/room-tba/commit/8b7bedd0fe37b93736203803d3ad9c09e1a3dbb6))
- **nav:** give Colleges, Orgs and Classes a mobile home, drop the dead rail ([63ba9f4](https://github.com/uplbtools/room-tba/commit/63ba9f42e4fcb6483f5036678423152c9a6d7d6f))
- **og:** give the share card's text its own surface ([#810](https://github.com/uplbtools/room-tba/issues/810)) ([73c0832](https://github.com/uplbtools/room-tba/commit/73c0832d465d46929ca66e19b6dbc04b525488b9)), closes [#890](https://github.com/uplbtools/room-tba/issues/890) [#809](https://github.com/uplbtools/room-tba/issues/809) [#822](https://github.com/uplbtools/room-tba/issues/822) [#826](https://github.com/uplbtools/room-tba/issues/826) [#831](https://github.com/uplbtools/room-tba/issues/831) [#834](https://github.com/uplbtools/room-tba/issues/834) [#868](https://github.com/uplbtools/room-tba/issues/868) [#868](https://github.com/uplbtools/room-tba/issues/868) [#908](https://github.com/uplbtools/room-tba/issues/908)

### Features

- **3d:** infer room placements and stop dead-ending on missing footprints ([#795](https://github.com/uplbtools/room-tba/issues/795)) ([15b25c6](https://github.com/uplbtools/room-tba/commit/15b25c63dfda0e70fb8dc3d6ffdde3cd40d73784)), closes [#879](https://github.com/uplbtools/room-tba/issues/879) [#887](https://github.com/uplbtools/room-tba/issues/887) [#888](https://github.com/uplbtools/room-tba/issues/888)
- **calendar:** show the registrar academic calendar milestones ([#805](https://github.com/uplbtools/room-tba/issues/805)) ([634c5ae](https://github.com/uplbtools/room-tba/commit/634c5ae0b24621a26130f9c0577ca2cadc1aa61f))
- **data:** read-only campus data audit for wrong pins and missing links ([#892](https://github.com/uplbtools/room-tba/issues/892)) ([a153008](https://github.com/uplbtools/room-tba/commit/a153008fb3344fa91c11ab7420dafac959c860e2)), closes [#886](https://github.com/uplbtools/room-tba/issues/886) [#890](https://github.com/uplbtools/room-tba/issues/890) [#809](https://github.com/uplbtools/room-tba/issues/809) [#822](https://github.com/uplbtools/room-tba/issues/822) [#826](https://github.com/uplbtools/room-tba/issues/826) [#831](https://github.com/uplbtools/room-tba/issues/831) [#834](https://github.com/uplbtools/room-tba/issues/834) [#868](https://github.com/uplbtools/room-tba/issues/868) [#868](https://github.com/uplbtools/room-tba/issues/868) [#908](https://github.com/uplbtools/room-tba/issues/908)
- **feedback:** in-app feedback box with Discord notification ([#888](https://github.com/uplbtools/room-tba/issues/888)) ([234c49a](https://github.com/uplbtools/room-tba/commit/234c49a6f2559d570e1975b463794846aee5f4ce)), closes [#881](https://github.com/uplbtools/room-tba/issues/881) [#879](https://github.com/uplbtools/room-tba/issues/879) [#890](https://github.com/uplbtools/room-tba/issues/890) [#809](https://github.com/uplbtools/room-tba/issues/809) [#822](https://github.com/uplbtools/room-tba/issues/822) [#826](https://github.com/uplbtools/room-tba/issues/826) [#831](https://github.com/uplbtools/room-tba/issues/831) [#834](https://github.com/uplbtools/room-tba/issues/834) [#868](https://github.com/uplbtools/room-tba/issues/868) [#868](https://github.com/uplbtools/room-tba/issues/868) [#908](https://github.com/uplbtools/room-tba/issues/908)
- **map-chrome:** desktop + mobile redesign chrome ([1c51738](https://github.com/uplbtools/room-tba/commit/1c51738d7aaee2e0915ab9d6779db016c3f68dc3))
- **map-chrome:** GMaps-style bottom sheet for entity details ([6da3aec](https://github.com/uplbtools/room-tba/commit/6da3aecd1322811822f2eb4bc86fab92422520b8))
- **map-chrome:** mobile search overlay and half-sheet peek ([42b6daa](https://github.com/uplbtools/room-tba/commit/42b6daad4b1e6ea677a36e1e6d13c17cbc449ed3))
- **rooms:** store the unabbreviated room name in full_name ([#879](https://github.com/uplbtools/room-tba/issues/879)) ([bef1185](https://github.com/uplbtools/room-tba/commit/bef1185bbea4be258ca39815011ed93bb628cb58)), closes [#875](https://github.com/uplbtools/room-tba/issues/875)

## [2.12.3](https://github.com/uplbtools/room-tba/compare/v2.12.2...v2.12.3) (2026-08-04)

### Bug Fixes

- **map-chrome:** give the status a zero flex basis so it shrinks, not wraps ([#937](https://github.com/uplbtools/room-tba/issues/937)) ([a23fcc6](https://github.com/uplbtools/room-tba/commit/a23fcc6ba4560f9e67381f8df0abbf4e8447c85d)), closes [#935](https://github.com/uplbtools/room-tba/issues/935) [#935](https://github.com/uplbtools/room-tba/issues/935)

## [2.12.2](https://github.com/uplbtools/room-tba/compare/v2.12.1...v2.12.2) (2026-08-04)

### Bug Fixes

- **ci:** check migrations against a run schema, not E2E public ([#926](https://github.com/uplbtools/room-tba/issues/926)) ([d208c92](https://github.com/uplbtools/room-tba/commit/d208c923850bcea4b1b162f57b730deed51ffaf3)), closes [#773](https://github.com/uplbtools/room-tba/issues/773)
- **search:** escape backslash in LIKE patterns, and share one implementation ([#928](https://github.com/uplbtools/room-tba/issues/928)) ([e2a26e7](https://github.com/uplbtools/room-tba/commit/e2a26e7b929cc8404dc855f89b619d393dc59f45))

## [2.12.1](https://github.com/uplbtools/room-tba/compare/v2.12.0...v2.12.1) (2026-08-04)

### Bug Fixes

- **map-chrome:** let the pill wrap again, the status ellipsises instead ([#935](https://github.com/uplbtools/room-tba/issues/935)) ([3de4824](https://github.com/uplbtools/room-tba/commit/3de4824a5a676f6058d6611cd1ed867397dcb815)), closes [#905](https://github.com/uplbtools/room-tba/issues/905) [#905](https://github.com/uplbtools/room-tba/issues/905)

# [2.12.0](https://github.com/uplbtools/room-tba/compare/v2.11.2...v2.12.0) (2026-08-04)

### Features

- **social:** surface the UPLB Tools accounts where the app has just helped ([#932](https://github.com/uplbtools/room-tba/issues/932)) ([1019510](https://github.com/uplbtools/room-tba/commit/1019510928d13b8fe46e123764dac99162a62fb0))

## [2.11.2](https://github.com/uplbtools/room-tba/compare/v2.11.1...v2.11.2) (2026-08-04)

### Bug Fixes

- **ci:** bound the E2E connection budget under the pooler cap ([#929](https://github.com/uplbtools/room-tba/issues/929)) ([35bc7d3](https://github.com/uplbtools/room-tba/commit/35bc7d3f924a6dff0915587151fb9318f402b5f5)), closes [#773](https://github.com/uplbtools/room-tba/issues/773) [#766](https://github.com/uplbtools/room-tba/issues/766)

## [2.11.1](https://github.com/uplbtools/room-tba/compare/v2.11.0...v2.11.1) (2026-08-04)

### Bug Fixes

- **map:** credit the basemap that actually served the tiles ([#922](https://github.com/uplbtools/room-tba/issues/922)) ([36aeb16](https://github.com/uplbtools/room-tba/commit/36aeb162840f00dd152e936e8ba1cddefa114809)), closes [#863](https://github.com/uplbtools/room-tba/issues/863) [#883](https://github.com/uplbtools/room-tba/issues/883)
- **settings:** restructure the settings modal into scannable rows ([#919](https://github.com/uplbtools/room-tba/issues/919)) ([8b47a39](https://github.com/uplbtools/room-tba/commit/8b47a39fe175cc20ea811e5630602b6bf2a96aa2))

# [2.11.0](https://github.com/uplbtools/room-tba/compare/v2.10.4...v2.11.0) (2026-08-04)

### Features

- **links:** add the UPLB Tools Facebook and Instagram pages ([#917](https://github.com/uplbtools/room-tba/issues/917)) ([ca09e74](https://github.com/uplbtools/room-tba/commit/ca09e7469787fb98a7af90c5eafc23be6fcb4432))

## [2.10.4](https://github.com/uplbtools/room-tba/compare/v2.10.3...v2.10.4) (2026-08-04)

### Bug Fixes

- **wiki:** make the wiki read like reference material ([#915](https://github.com/uplbtools/room-tba/issues/915)) ([1ad8f0d](https://github.com/uplbtools/room-tba/commit/1ad8f0d87ec8a0cb3fc255a981657105543dd346))

## [2.10.3](https://github.com/uplbtools/room-tba/compare/v2.10.2...v2.10.3) (2026-08-04)

### Bug Fixes

- **dorms:** let gender be null instead of forcing a guess ([#914](https://github.com/uplbtools/room-tba/issues/914)) ([b6b06a1](https://github.com/uplbtools/room-tba/commit/b6b06a1021ffa900b1c0724f714bc2621e9e945c))

## [2.10.2](https://github.com/uplbtools/room-tba/compare/v2.10.1...v2.10.2) (2026-08-04)

### Bug Fixes

- **contributions:** rank public contributors and split the editor board ([#906](https://github.com/uplbtools/room-tba/issues/906)) ([f6c9a66](https://github.com/uplbtools/room-tba/commit/f6c9a660b59612a7bc696cb127f4724c911e1c40))

## [2.10.1](https://github.com/uplbtools/room-tba/compare/v2.10.0...v2.10.1) (2026-08-04)

### Bug Fixes

- **map-chrome:** stop the status bar splitting the pill and unblock the credit links ([#905](https://github.com/uplbtools/room-tba/issues/905)) ([6c1e4c6](https://github.com/uplbtools/room-tba/commit/6c1e4c68960e092496a41151322321be680b6bed)), closes [#893](https://github.com/uplbtools/room-tba/issues/893) [#893](https://github.com/uplbtools/room-tba/issues/893) [#893](https://github.com/uplbtools/room-tba/issues/893)

# [2.10.0](https://github.com/uplbtools/room-tba/compare/v2.9.1...v2.10.0) (2026-08-04)

### Features

- **flora:** add the flora schema and public read endpoint ([#908](https://github.com/uplbtools/room-tba/issues/908)) ([28e23a5](https://github.com/uplbtools/room-tba/commit/28e23a5a640f2e46bd8eab9d327f42e46e3de010))

## [2.9.1](https://github.com/uplbtools/room-tba/compare/v2.9.0...v2.9.1) (2026-08-04)

### Bug Fixes

- **changelog:** backfill 2.4.0-2.7.1 and unblock the version-sync PR ([#890](https://github.com/uplbtools/room-tba/issues/890)) ([dd2b7b8](https://github.com/uplbtools/room-tba/commit/dd2b7b885687251c5a15b8895a4f6725949f9a49)), closes [#809](https://github.com/uplbtools/room-tba/issues/809) [#822](https://github.com/uplbtools/room-tba/issues/822) [#826](https://github.com/uplbtools/room-tba/issues/826) [#831](https://github.com/uplbtools/room-tba/issues/831) [#834](https://github.com/uplbtools/room-tba/issues/834) [#868](https://github.com/uplbtools/room-tba/issues/868) [#868](https://github.com/uplbtools/room-tba/issues/868)

# [2.9.0](https://github.com/uplbtools/room-tba/compare/v2.8.0...v2.9.0) (2026-08-04)

### Features

- **proposals:** add map preview, undo, and shortcuts to the approver queue ([#895](https://github.com/uplbtools/room-tba/issues/895)) ([7f138ac](https://github.com/uplbtools/room-tba/commit/7f138ac84f9809041a336434f23b948f18ae7f54))
- add Tailwind CSS ([95f88ff](https://github.com/uplbtools/room-tba/commit/95f88ff9711515f4018ea03a584af428f9a8352f))

### Bug Fixes

- **map-chrome:** reflow the bottom chrome so no control is clipped at 320px ([#893](https://github.com/uplbtools/room-tba/issues/893)) ([f45e6cc](https://github.com/uplbtools/room-tba/commit/f45e6cc15bc662dffce31cd04285122dd285bc88))
- **proposals:** make the approver queue usable at 59 pending ([#887](https://github.com/uplbtools/room-tba/issues/887)) ([40df657](https://github.com/uplbtools/room-tba/commit/40df65773d7ec375b6369b70dc68f831bf0d3ab4))

# [2.8.0](https://github.com/uplbtools/room-tba/compare/v2.7.1...v2.8.0) (2026-08-04)

### Features

- **settings:** add a Storage section with Resync campus data and Clear cached data ([#882](https://github.com/uplbtools/room-tba/issues/882)) ([91681bc](https://github.com/uplbtools/room-tba/commit/91681bc0a68262905c42696a2d8ade7824f201e8))
- **data:** record editor history for bulk maintenance operations ([#878](https://github.com/uplbtools/room-tba/issues/878)) ([bc34ff4](https://github.com/uplbtools/room-tba/commit/bc34ff42e78240e4f4359b6afe69678d0098a62b))
- **presence:** replace the fabricated online counter with real session presence ([#874](https://github.com/uplbtools/room-tba/issues/874)) ([ed97b4f](https://github.com/uplbtools/room-tba/commit/ed97b4fbcb9f9386eb6064386beca763923ba821))

### Bug Fixes

- **local:** closeLocalDB referenced an undeclared localDB ([626f780](https://github.com/uplbtools/room-tba/commit/626f78001e7acc3d18bc026646ecb445bbd49eea))
- **map:** fall back to a keyless basemap when MapTiler rejects the key ([#883](https://github.com/uplbtools/room-tba/issues/883)) ([49cc328](https://github.com/uplbtools/room-tba/commit/49cc3287d9d77e7adf80cee7d7b7c60ff3db8e07))

### Performance Improvements

- **boot:** defer PGlite and batch the sync probes ([#880](https://github.com/uplbtools/room-tba/issues/880)) ([9168374](https://github.com/uplbtools/room-tba/commit/916837476441339c7257046793fa4350a7acae89))

## [2.7.1](https://github.com/uplbtools/room-tba/compare/v2.7.0...v2.7.1) (2026-08-04)

### Bug Fixes

- **sync:** show a single retry affordance when campus sync fails ([#869](https://github.com/uplbtools/room-tba/issues/869)) ([d837809](https://github.com/uplbtools/room-tba/commit/d8378092db6eb5912c40b3ba154a5db8aa6e4c92))

# [2.7.0](https://github.com/uplbtools/room-tba/compare/v2.6.1...v2.7.0) (2026-08-03)

### Bug Fixes

- **map-chrome:** show OSM and MapTiler credits without a click ([1e86cea](https://github.com/uplbtools/room-tba/commit/1e86cea8814a14d3027d1467b9251d20d51717e7))

### Features

- **classes:** probable location for Room TBA sections ([#846](https://github.com/uplbtools/room-tba/issues/846)) ([#849](https://github.com/uplbtools/room-tba/issues/849)) ([92f063f](https://github.com/uplbtools/room-tba/commit/92f063f49a0bba8532fa987423cc47b46bc3eaff))
- **fork:** campus.config owns terrain, transit, e2e fixtures + fork:init ([#844](https://github.com/uplbtools/room-tba/issues/844)) ([3e1b59c](https://github.com/uplbtools/room-tba/commit/3e1b59c6223cfed85e9fea3f2968fbecd3a93c21))
- **fork:** interactive fork wizard at /fork ([#841](https://github.com/uplbtools/room-tba/issues/841)) ([#843](https://github.com/uplbtools/room-tba/issues/843)) ([4460b43](https://github.com/uplbtools/room-tba/commit/4460b433b6243ec041154519a00251c233c3d56d))
- **fork:** sample campus seed + generic class importer ([#842](https://github.com/uplbtools/room-tba/issues/842)) ([d010246](https://github.com/uplbtools/room-tba/commit/d010246899ec71979b46b9b469640d813a3a9729))
- **map:** measure-route tool with walk/cycle/drive times ([#848](https://github.com/uplbtools/room-tba/issues/848)) ([#851](https://github.com/uplbtools/room-tba/issues/851)) ([cbc7755](https://github.com/uplbtools/room-tba/commit/cbc77551c8c1dfc5c21df9f9d401cf796a25d423)), closes [#847](https://github.com/uplbtools/room-tba/issues/847) [#847](https://github.com/uplbtools/room-tba/issues/847) [#847](https://github.com/uplbtools/room-tba/issues/847)
- **map:** travel-time isochrone tool over vendored campus walk graph ([#847](https://github.com/uplbtools/room-tba/issues/847)) ([#850](https://github.com/uplbtools/room-tba/issues/850)) ([9c787d7](https://github.com/uplbtools/room-tba/commit/9c787d7d8be57f9614c82bda8fa73d9a1603e0ed))
- **today:** one-tap day route with walking totals ([#839](https://github.com/uplbtools/room-tba/issues/839)) ([#845](https://github.com/uplbtools/room-tba/issues/845)) ([abb37e3](https://github.com/uplbtools/room-tba/commit/abb37e3b84180c70a5c07891e3ae812ff31bcfb2))

## [2.6.1](https://github.com/uplbtools/room-tba/compare/v2.6.0...v2.6.1) (2026-07-28)

### Bug Fixes

- **ui:** improve mobile modal readability and add online counter ([#832](https://github.com/uplbtools/room-tba/issues/832)) ([c4d3de1](https://github.com/uplbtools/room-tba/commit/c4d3de15edf58710ed6cefb9131f114d405bf784))

# [2.6.0](https://github.com/uplbtools/room-tba/compare/v2.5.2...v2.6.0) (2026-07-28)

### Features

- **route:** shareable walking routes between two campus places ([#829](https://github.com/uplbtools/room-tba/issues/829)) ([dd17473](https://github.com/uplbtools/room-tba/commit/dd1747313eadbfeeab864c0407a398cf649a40fd)), closes [#651](https://github.com/uplbtools/room-tba/issues/651)

## [2.5.2](https://github.com/uplbtools/room-tba/compare/v2.5.1...v2.5.2) (2026-07-27)

### Bug Fixes

- **seo:** point the site at room-tba.uplb.tools ([e3a0533](https://github.com/uplbtools/room-tba/commit/e3a0533ab72aa8a95393e59de9d4c1561957317d))
- **transit:** make route stops clickable ([0032762](https://github.com/uplbtools/room-tba/commit/00327629f62faac9645987194adb6a89b7c0a60c))

## [2.5.1](https://github.com/uplbtools/room-tba/compare/v2.5.0...v2.5.1) (2026-07-27)

### Bug Fixes

- **pwa:** stop a stale service worker from leaving a blank page ([b4c7c58](https://github.com/uplbtools/room-tba/commit/b4c7c5817b04fa763bd666c4d0fc01e0b5376e8e))
- **ui:** stop settings buttons stretching to full panel width ([defd445](https://github.com/uplbtools/room-tba/commit/defd445b84afabafa4466187ea778e4b5fdda3b8))

# [2.5.0](https://github.com/uplbtools/room-tba/compare/v2.4.0...v2.5.0) (2026-07-27)

### Bug Fixes

- **og:** drop the redundant wordmark headline on the default card ([53ddf10](https://github.com/uplbtools/room-tba/commit/53ddf10584d4d9641b175be3e33581471fa71a09))

### Features

- **announcements:** in-app announcements panel with unread badge ([85c6acd](https://github.com/uplbtools/room-tba/commit/85c6acd22f484d61ab388acc37313d69811f6dc5)), closes [#777](https://github.com/uplbtools/room-tba/issues/777) [#777](https://github.com/uplbtools/room-tba/issues/777)
- **today:** add a Today screen for the day's planned classes ([f2a1174](https://github.com/uplbtools/room-tba/commit/f2a11743ba1c0eb32491cc18a178b149f204214f)), closes [#774](https://github.com/uplbtools/room-tba/issues/774)

# [2.4.0](https://github.com/uplbtools/room-tba/compare/v2.3.1...v2.4.0) (2026-07-26)

### Bug Fixes

- **ci:** stop failing fork PRs on secrets they cannot have ([7adca83](https://github.com/uplbtools/room-tba/commit/7adca83b96e05f302ed0a9bf50c9e4160fc912b4)), closes [#789](https://github.com/uplbtools/room-tba/issues/789)
- **dorms:** require name agreement before rendering a Kubo CTA ([eebd1e9](https://github.com/uplbtools/room-tba/commit/eebd1e96ed029bdf89d6486b3283b0b065155505))
- **e2e:** give every CI e2e run its own database schema ([eec5863](https://github.com/uplbtools/room-tba/commit/eec58630eaaf6a894e1e06420d3cb47413f3c4fb)), closes [#773](https://github.com/uplbtools/room-tba/issues/773)
- **e2e:** keep the drizzle dir lookup lazy for Node-side importers ([f25cd98](https://github.com/uplbtools/room-tba/commit/f25cd982ee4324effa314f56708b359759df1c99))
- **e2e:** make history revert integration test order-independent ([466b865](https://github.com/uplbtools/room-tba/commit/466b8655edd49fa86c98c290412bae3614b20f84)), closes [#756](https://github.com/uplbtools/room-tba/issues/756)
- **e2e:** point the reset list at the renamed 0040 backfill ([9dca8f7](https://github.com/uplbtools/room-tba/commit/9dca8f73f76c6a05f35e2e1c8d3dea920e1a95af))
- **e2e:** stop transit integration test deleting the seeded Playwright stop ([3c2efe5](https://github.com/uplbtools/room-tba/commit/3c2efe5d2721cbb7a94f167ccec7b0c6d8653ca7)), closes [763/#765](https://github.com/uplbtools/room-tba/issues/765)
- exclude /og.png from ISR so OG cards vary by query string ([#651](https://github.com/uplbtools/room-tba/issues/651)) ([9dabf08](https://github.com/uplbtools/room-tba/commit/9dabf084913b453d428d9880329a73ea8dd00a39))
- pre-release review findings ([8132e7e](https://github.com/uplbtools/room-tba/commit/8132e7eca4d23d3258ce80b131aed60cad5a9c06))
- remove duplicate Donate link in site footer ([dcb0af8](https://github.com/uplbtools/room-tba/commit/dcb0af843b5f11e15e62ab00d556aebaf08e36d5))
- stop nav tooltips flashing when the sidebar collapses ([cd8c313](https://github.com/uplbtools/room-tba/commit/cd8c313a740b7955270cf01b12e9d4f0085febac)), closes [#755](https://github.com/uplbtools/room-tba/issues/755)
- **test:** restore the 20s integration timeout ([bc70344](https://github.com/uplbtools/room-tba/commit/bc70344ac2b8769e14dc37ed5b01c1fece41ed48)), closes [#786](https://github.com/uplbtools/room-tba/issues/786)
- **test:** stop DormResult test dialing localhost:3000, fix stale CTA assertions ([6d1a16d](https://github.com/uplbtools/room-tba/commit/6d1a16d78b80ed0233340109d14aaf7fca02a1d0))
- **test:** use the schema-aware client in the cursor pagination suite ([7e5262c](https://github.com/uplbtools/room-tba/commit/7e5262cae2e95d772f56ab120b95d3ae38bc82c6)), closes [#781](https://github.com/uplbtools/room-tba/issues/781)
- **ui:** address skeleton review, drop remount key and guard the room race ([27f81ad](https://github.com/uplbtools/room-tba/commit/27f81ad1f4b00fb4560ba18c35e40fe298a0e626)), closes [#key](https://github.com/uplbtools/room-tba/issues/key)
- **ui:** live-review findings from the pre-release pass ([7545de7](https://github.com/uplbtools/room-tba/commit/7545de785ca7eb614eed614e059f39d40d706eff))

### Features

- **api:** cursor pagination for /api/classes and side-panel consumers ([ef29000](https://github.com/uplbtools/room-tba/commit/ef290004074627de803a16fd90401c1d2bf04c4e)), closes [#412](https://github.com/uplbtools/room-tba/issues/412)
- **calendar:** add academic calendar viewer at /calendar ([#408](https://github.com/uplbtools/room-tba/issues/408)) ([6ad4e0a](https://github.com/uplbtools/room-tba/commit/6ad4e0a1edd0115cf1f1bdeeea1d04460bed9d03)), closes [#335](https://github.com/uplbtools/room-tba/issues/335)
- **dorms:** add verified Kubo listing links ([350aeb1](https://github.com/uplbtools/room-tba/commit/350aeb11043a931dca4563c885dfa2db1ac430a9))
- **dorms:** integrate live Kubo directory for reservation CTAs ([bdb2e66](https://github.com/uplbtools/room-tba/commit/bdb2e669a7a619673ef71c59a48ce614d5c1b0f8))
- **kubo:** update environment config, button layout and placement ([d27b378](https://github.com/uplbtools/room-tba/commit/d27b378b98ff93325de878c01eda06cc3d3bfffc))
- **map:** filled pin glyphs instead of stroke icons ([04d8ea1](https://github.com/uplbtools/room-tba/commit/04d8ea1c2828f54a77695723401e05c3f99f2390))
- **map:** highlight my class buildings + zoom-gated POI pins ([4ac9ca8](https://github.com/uplbtools/room-tba/commit/4ac9ca891ffbd9463c63890a818bb65b28d1cf21))
- **nav:** donate entry in the sidebar contributors group ([ac5ceb9](https://github.com/uplbtools/room-tba/commit/ac5ceb968004ed8fc26ba7a545a804c359f60f8f))
- **ui:** add EntitySkeleton loading states for entity panels ([08c1b44](https://github.com/uplbtools/room-tba/commit/08c1b4470fac0ad21e9df47e15a8f258a5d9767b))
- **wiki:** git-backed authors, history, and Wikipedia-style layout ([6bf239d](https://github.com/uplbtools/room-tba/commit/6bf239d9a86f8fd93065a69259361ddcfd4a9a2a))

## [2.3.1](https://github.com/uplbtools/room-tba/compare/v2.3.0...v2.3.1) (2026-07-21)

### Bug Fixes

- **backup:** install deps before R2 upload ([57b793f](https://github.com/uplbtools/room-tba/commit/57b793f2434da83777c8a7cdb9c9fa2e17b13326))

# [2.3.0](https://github.com/uplbtools/room-tba/compare/v2.2.0...v2.3.0) (2026-07-21)

### Bug Fixes

- **ci:** preload path and biome format for staging CI/E2E ([948e5b3](https://github.com/uplbtools/room-tba/commit/948e5b3db0169f4ab449e45026faa595f80176fd))
- **ci:** resolve integration preload path for bun test ([5490a82](https://github.com/uplbtools/room-tba/commit/5490a82272835b676b066ec50505c45273c503dd))
- **map-tools:** drop leftover Makiling Trail wiring ([e5dc1a1](https://github.com/uplbtools/room-tba/commit/e5dc1a15e762156da4dd5981abcbeaaee84c876c))
- **map:** defer draft-pin easeTo camera move to rAF ([020f8f6](https://github.com/uplbtools/room-tba/commit/020f8f6c1c09fe2b577a5f4f43041a795f8ab8d4))
- **perf:** make desktop-only CSS split viewport-based, not UA-sniffed ([3ec954a](https://github.com/uplbtools/room-tba/commit/3ec954af10e37b9ac6e30720c0606e065b358788))
- **proposals:** harden public submit abuse controls ([#223](https://github.com/uplbtools/room-tba/issues/223)) ([df15a54](https://github.com/uplbtools/room-tba/commit/df15a5438669f302d82e157d6562cc5e719c3205))
- **proposals:** key rate-limit IP bucket by auth state ([2b21546](https://github.com/uplbtools/room-tba/commit/2b21546144d351c7f5182ec372bf6e6a8cb9f2a7))
- **sheet:** handle pointercancel, fix no-op overflow clip, test drag logic ([fa0e6cf](https://github.com/uplbtools/room-tba/commit/fa0e6cfac8456a62b6ec9db581293d1d43332aa2))
- **ui:** polish landing modal layout and privacy footer text ([7e6a300](https://github.com/uplbtools/room-tba/commit/7e6a30064a579cc21a772d0a4171c222b86a9c86))

### Features

- add Makiling Trail overlay with stations ([#716](https://github.com/uplbtools/room-tba/issues/716)) ([56a84eb](https://github.com/uplbtools/room-tba/commit/56a84eb192dd3e797495f754138e0c85df435744))
- **contributions:** track direct editor publishes, expose "my contributions" ([9df8097](https://github.com/uplbtools/room-tba/commit/9df8097f0be5f2873c70d8240d6ee2e28611a177))
- **contributor:** WYSIWYG draft pin preview for suggest addition ([6e9ce6b](https://github.com/uplbtools/room-tba/commit/6e9ce6bda7815aa4e3ecba1936485b167d0be552))
- **donate:** one-time donations via PayMongo checkout ([8156795](https://github.com/uplbtools/room-tba/commit/81567952864f3d92e459b512d6ebac483b89872f))
- donation page with GCash info for UPLB Tools ([#718](https://github.com/uplbtools/room-tba/issues/718)) ([b2568ea](https://github.com/uplbtools/room-tba/commit/b2568ea0cbd875eb4d124fa3fd232fd35d61253b))
- **faq:** student FAQ page with 3D model answers ([2b93ffd](https://github.com/uplbtools/room-tba/commit/2b93ffd6ed6225bd2cc9ed1d5f9259c9f9d38ee9)), closes [#410](https://github.com/uplbtools/room-tba/issues/410)
- Google Maps-style mobile detail sheet drag ([#411](https://github.com/uplbtools/room-tba/issues/411)) ([3816971](https://github.com/uplbtools/room-tba/commit/3816971ec50a8dc05d970d00aa8211eb2aa8a09e))
- **map-tools:** wire Makiling Trail into the Map Tools flyout ([b1846f8](https://github.com/uplbtools/room-tba/commit/b1846f858198e210123290ee55ffc2c78aa16b56))
- **scripts:** add fork:check — scan for UPLB strings a fork must replace ([#707](https://github.com/uplbtools/room-tba/issues/707)) ([46e995e](https://github.com/uplbtools/room-tba/commit/46e995eec16ca8902bd94af5c5694f092fcc21c7))
- **side-panel:** whimsical EntityEmptyState for rooms and classes ([e170675](https://github.com/uplbtools/room-tba/commit/e170675b69cc17dbe476bd91bef35f4fb10cfba0)), closes [#427](https://github.com/uplbtools/room-tba/issues/427)
- **sponsors:** add curated sponsor ad zones, tracking, and funding docs ([92ed2e3](https://github.com/uplbtools/room-tba/commit/92ed2e3c608ab6428890481b01fcfd6fb96a1712))
- **sponsors:** add Kape Kalabaw demo sponsor and fix banner layout ([f1d7b5b](https://github.com/uplbtools/room-tba/commit/f1d7b5b891f14a5c094404f0bc879bb72c330c97))
- **sponsors:** sponsored map pins at real sponsor locations ([4bb6037](https://github.com/uplbtools/room-tba/commit/4bb6037815f1377492a61407a467dd4c95c0b292))

### Performance Improvements

- split desktop-only CSS for mobile users ([#716](https://github.com/uplbtools/room-tba/issues/716)) ([0532ceb](https://github.com/uplbtools/room-tba/commit/0532cebb22a98a587443a7d1d887fa676fee601c))

# [2.2.0](https://github.com/uplbtools/room-tba/compare/v2.1.1...v2.2.0) (2026-07-21)

### Bug Fixes

- **a11y:** image dims, 44px chrome controls, and drawer closes ([94dae9e](https://github.com/uplbtools/room-tba/commit/94dae9e21ff6cedabe5032c07b1d8b3c56a71ccd))
- **a11y:** set width, height, and decoding on key images ([fddc3ab](https://github.com/uplbtools/room-tba/commit/fddc3ab2429c33f4b10e8fa788f21a50b82d19c6))
- **amis:** import RCT/CPT and harden class-row extraction ([0f1478e](https://github.com/uplbtools/room-tba/commit/0f1478ecdcf67ae1021d5d4ff9d87f1ce42fc61a))
- **auth:** stop Turnstile siteverify remoteip false fails ([4b57c75](https://github.com/uplbtools/room-tba/commit/4b57c756ce79f9d6eb4e436f8f98e635ad13d5ca))
- **cache-first:** restore RoomClassesStore after room-scoped merge ([7919d37](https://github.com/uplbtools/room-tba/commit/7919d370f3d7d848c259cda16b40a71430d2b9eb))
- change stacking context of finalExamScreen ([c81ac74](https://github.com/uplbtools/room-tba/commit/c81ac740a1ae404730b1ddf680fa17f4117be87b))
- **css:** use font-display swap for Inter ([15ece7e](https://github.com/uplbtools/room-tba/commit/15ece7e4011f178d1094dc5eb4173ed47ea3c250))
- **editor:** improve suggest form contrast ([883dac2](https://github.com/uplbtools/room-tba/commit/883dac28a3c04502fd43c4bcbe43c3c1ed7e7ac9))
- **editor:** improve suggest form contrast ([822440c](https://github.com/uplbtools/room-tba/commit/822440c3fd4336bdfa4db6ef514150dbcdbaeb92)), closes [#426](https://github.com/uplbtools/room-tba/issues/426) [#238](https://github.com/uplbtools/room-tba/issues/238)
- flex alignment messes up bottom right toolbar ([a87b3e0](https://github.com/uplbtools/room-tba/commit/a87b3e0701555cd845218940f46498737e73b1b2))
- **modal:** open Project Contributors tab reliably ([#679](https://github.com/uplbtools/room-tba/issues/679)) ([27e84e0](https://github.com/uplbtools/room-tba/commit/27e84e066d86ba155d2989382b4ff383ec617cc7)), closes [#683](https://github.com/uplbtools/room-tba/issues/683)
- **offline:** generate PGlite init SQL from drizzle/schema.ts ([3d48f27](https://github.com/uplbtools/room-tba/commit/3d48f27ca7621f780fa44b0d4b50589168676881))
- **planner:** import and group recitation (RCT) sections ([5d31cf7](https://github.com/uplbtools/room-tba/commit/5d31cf7bd174bdf323def98ebf66431135d16302))
- **quick:** change PWA config deny list to view wiki route ([6f9825e](https://github.com/uplbtools/room-tba/commit/6f9825ed95263db8eb8c089bb3a3bc152d2d10ca))
- **room:** keep schedules room-scoped ([cadf084](https://github.com/uplbtools/room-tba/commit/cadf0843aecd79218cdc02d7053069d302407c83)), closes [#301](https://github.com/uplbtools/room-tba/issues/301)
- **sidebar:** keep mobile rail open for settings accordion ([e31c0c3](https://github.com/uplbtools/room-tba/commit/e31c0c34156cb37dba6f07e851f84ba787d48e61))
- **tsconfig:** typecheck scripts and drizzle with path aliases ([ac686d1](https://github.com/uplbtools/room-tba/commit/ac686d11700cfa11e98df325c41b9dc4368af218))
- **ui:** grow side-panel handle and close to 44px targets ([49fce87](https://github.com/uplbtools/room-tba/commit/49fce87d95eeafa3a62ac1589af06f92cac5f6dc))
- **wiki:** bust Cloudflare-poisoned CSS hash for section-times ([c060d84](https://github.com/uplbtools/room-tba/commit/c060d84378fab1edcb050331d15db3688a96f1b3))

### Features

- **agent-tooling:** vend Hallmark skill and apply UI slop fixes ([4ce71de](https://github.com/uplbtools/room-tba/commit/4ce71de6ecd72046f6f9ed00fddbbb31b2c3e4d9))
- **buildings:** add CR facilities list ([27d7610](https://github.com/uplbtools/room-tba/commit/27d7610fec3672c83467893b932d3490e2996b9e))
- **buildings:** CR facilities list — saan may bidet? ([5f50f0f](https://github.com/uplbtools/room-tba/commit/5f50f0f9e8165d6e3dd13eac967bf397ef1d97d3))
- **cache-first:** paint PGlite data before network sync ([#415](https://github.com/uplbtools/room-tba/issues/415)) ([24512d1](https://github.com/uplbtools/room-tba/commit/24512d1a70e356ea642cdf116dafe545c9de0c0d))
- **credits:** add live editor roster ([5b7f46d](https://github.com/uplbtools/room-tba/commit/5b7f46dd2eac31371c9fea95a9bdb99988e4a960))
- **credits:** add live editor roster ([6726abd](https://github.com/uplbtools/room-tba/commit/6726abd2ef80589e745006093c00084c92f0ed6a))
- **data:** add fill-only seed for 2026-07 deep-research findings ([1a5e838](https://github.com/uplbtools/room-tba/commit/1a5e8385da3072617e5b140a0ad1719ebe9f2c95))
- **data:** fill 19 more division website links from report 2 ([bdf8351](https://github.com/uplbtools/room-tba/commit/bdf83519190a613505ca83628b9304a4d9eaa6c9))
- **data:** import roomless class types for class search ([#418](https://github.com/uplbtools/room-tba/issues/418)) ([ffe0c79](https://github.com/uplbtools/room-tba/commit/ffe0c7926bdf0838dcde46b51d6dbac37763b3b8))
- **data:** import roomless class types for search ([c35b6b4](https://github.com/uplbtools/room-tba/commit/c35b6b4211401afb67716cd7600064619dd4c25d))
- **infra:** staging banner via PUBLIC_APP_ENV ([2f6d8cc](https://github.com/uplbtools/room-tba/commit/2f6d8ccbc7c1e26f355ec32fe00acc39b7c34a67))
- **ops:** complete prod backup retention, alerts, and runbook ([17a3dd1](https://github.com/uplbtools/room-tba/commit/17a3dd147192dd5b865f5fd91926c1391b2848be)), closes [#281](https://github.com/uplbtools/room-tba/issues/281)
- **planner:** group course search rows by title ([7ea1e92](https://github.com/uplbtools/room-tba/commit/7ea1e9295838a9391d3f9e6730d1e42243a7c0d8))
- **share:** add premium entity cards and planner pubmat ([810886a](https://github.com/uplbtools/room-tba/commit/810886a00b59b6db0fb99d96551fe180d2090a28))
- **transit:** seed 7 inter-town jeepney/bus routes ([2778e69](https://github.com/uplbtools/room-tba/commit/2778e69220668c4006fbcddab3fceb6d4570d24f))
- **wiki:** add section-time guide ([dd97c99](https://github.com/uplbtools/room-tba/commit/dd97c9901636b381f6bcc9835c6f0b64fd4f7ab6))
- **wiki:** show Room TBA logo at top of wiki pages ([0136777](https://github.com/uplbtools/room-tba/commit/01367770324ec60fdc1fc947a0554e55e15a1d69))

## [2.1.1](https://github.com/uplbtools/room-tba/compare/v2.1.0...v2.1.1) (2026-07-13)

### Bug Fixes

- change stacking context of finalExamScreen ([#673](https://github.com/uplbtools/room-tba/issues/673)) ([6a93e84](https://github.com/uplbtools/room-tba/commit/6a93e848c150c987a8b5d3e31b9349c0608d6b39))

# [1.46.0](https://github.com/uplbtools/room-tba/compare/v1.45.0...v1.46.0) (2026-07-10)

### Bug Fixes

- **map-chrome:** equal-size bottom bar pills; single Messenger link ([2be567e](https://github.com/uplbtools/room-tba/commit/2be567ea215573b0ce5b20414761123467fdf7cc))
- **og:** restore designed social card on home; logo + no em dash on entity cards ([9731e4c](https://github.com/uplbtools/room-tba/commit/9731e4c7e4855761efac6c6a3f31dd90c04de16e))
- **search:** clear pin filter when a result outside its domain is selected ([81f39a4](https://github.com/uplbtools/room-tba/commit/81f39a4b1c2bbae92fbf91c7e59dd51ac1fbb34e))
- **security:** parse hostname instead of unanchored regex in seed link filter ([4401b9c](https://github.com/uplbtools/room-tba/commit/4401b9c08c3260a9dcc16c973dfe0b2d979b5c40))
- **ui:** real logo on splash badge; unscope entity-meta-chip base rule ([e431b05](https://github.com/uplbtools/room-tba/commit/e431b052f619c36586d92fbfe19f9329ee901696))

### Features

- **data:** seed 108 UPLB orgs, offices, and spots from researched directory ([95f26df](https://github.com/uplbtools/room-tba/commit/95f26df1bd1b5739ea2b049471221155f7535c6b))
- **map-chrome:** open suggest-addition as a centered modal, not a FAB popover ([c6b3a88](https://github.com/uplbtools/room-tba/commit/c6b3a886df0fe250336b7f5681a3494a33812558))
- **modal:** split leaderboard and data coverage out of Campus team tab ([d3a15d1](https://github.com/uplbtools/room-tba/commit/d3a15d10c1437bd5bee24b5c7bd67f5520ed54a8))
- **planner:** mobile-first chrome, action icons, browse pagination ([8a5dafd](https://github.com/uplbtools/room-tba/commit/8a5dafd561e75da2a94fbbae300279919c809597))
- **proposals:** reject anonymous submitter names reserved by accounts ([0e52448](https://github.com/uplbtools/room-tba/commit/0e52448f924a5df79b4cf056b468e06c8d5bfe32))
- **ui:** redesign loading splash as brand lockup ([51b1107](https://github.com/uplbtools/room-tba/commit/51b110724a0b6a2675bbd1e2800151c7682ff874)), closes [#app-loading-shell](https://github.com/uplbtools/room-tba/issues/app-loading-shell)

# [1.45.0](https://github.com/uplbtools/room-tba/compare/v1.44.2...v1.45.0) (2026-07-09)

### Bug Fixes

- **map-chrome:** float the mobile map-tools panel below the top bar ([bed84b0](https://github.com/uplbtools/room-tba/commit/bed84b0341765dbfc6b35a14bd1f41864e861c3d))
- **map-chrome:** stop the mobile sheet handle inheriting 4rem height ([268560a](https://github.com/uplbtools/room-tba/commit/268560a1ed617415d68688effd7f5732a55e9d19))
- **planner:** make section drag work on touch ([aae6662](https://github.com/uplbtools/room-tba/commit/aae66627221ce8f8ccefbb8b97af8b550b79aff2))
- **planner:** prevent mobile course-result overlap ([edd32a9](https://github.com/uplbtools/room-tba/commit/edd32a9dec0b938905fc38ad78b0c0aa38ee9686))
- **search:** place browse-chip and term rows in the mobile grid shell ([52d2eda](https://github.com/uplbtools/room-tba/commit/52d2eda89418a1332eccea2f21e29cc5582734fc))

### Features

- **modal:** full changelog in one click; review queue in a large modal ([0dd32aa](https://github.com/uplbtools/room-tba/commit/0dd32aa82c7af492ea184cb5db567cacc0f4aeda))
- **ui:** shared LoadingIndicator and complete button hover coverage ([a02f9a9](https://github.com/uplbtools/room-tba/commit/a02f9a9e868bc4402e3cefcb0108f01ec14c1b3e))

## [1.44.2](https://github.com/uplbtools/room-tba/compare/v1.44.1...v1.44.2) (2026-07-09)

### Bug Fixes

- **ci:** mkdir node_modules before frozen install (flaky ENOENT) ([#633](https://github.com/uplbtools/room-tba/issues/633)) ([52098ca](https://github.com/uplbtools/room-tba/commit/52098ca2a69724de4c610f067e4de731bca7b5ea))

## [1.44.1](https://github.com/uplbtools/room-tba/compare/v1.44.0...v1.44.1) (2026-07-09)

### Bug Fixes

- **ci:** pin bun to 1.3.12 (1.3.14 broke --frozen-lockfile) ([#632](https://github.com/uplbtools/room-tba/issues/632)) ([cc278c9](https://github.com/uplbtools/room-tba/commit/cc278c9d341de7939dc1351375fbba678af52714))

# [1.44.0](https://github.com/uplbtools/room-tba/compare/v1.43.1...v1.44.0) (2026-07-09)

### Features

- **planner:** duplicate/rename plans, image export, all-sections fetch; student-org info modal; surface signup ([#629](https://github.com/uplbtools/room-tba/issues/629)) ([319d9c6](https://github.com/uplbtools/room-tba/commit/319d9c60ed6c267f73a8848cf9bcdc1ad6f010cb))

## [1.43.1](https://github.com/uplbtools/room-tba/compare/v1.43.0...v1.43.1) (2026-07-09)

### Bug Fixes

- **planner:** update planner styling to fix bug ([1066d06](https://github.com/uplbtools/room-tba/commit/1066d0636df963a4a28335eb6a700ef584a681a9))

# [1.43.0](https://github.com/uplbtools/room-tba/compare/v1.42.1...v1.43.0) (2026-07-09)

### Features

- **auth:** contributor self-signup (attribution + username reservation) ([#623](https://github.com/uplbtools/room-tba/issues/623)) ([216813e](https://github.com/uplbtools/room-tba/commit/216813e9e8c2e5638e8d98c6ac0624d3d480b5db))

## [1.42.1](https://github.com/uplbtools/room-tba/compare/v1.42.0...v1.42.1) (2026-07-09)

### Bug Fixes

- **ci:** make pwa-legal guardrail tolerant of the denylist boundary group ([#625](https://github.com/uplbtools/room-tba/issues/625)) ([c195047](https://github.com/uplbtools/room-tba/commit/c1950476562ce0c8882034f4bf800e8178d0a581))

# [1.42.0](https://github.com/uplbtools/room-tba/compare/v1.41.0...v1.42.0) (2026-07-09)

### Features

- **planner:** intentional mobile layout (first pass) ([#621](https://github.com/uplbtools/room-tba/issues/621)) ([79b9dbe](https://github.com/uplbtools/room-tba/commit/79b9dbe2213f70832686a32f689e60a407a390f9))

# [1.41.0](https://github.com/uplbtools/room-tba/compare/v1.40.0...v1.41.0) (2026-07-09)

### Features

- **planner:** add a color legend for block types ([#620](https://github.com/uplbtools/room-tba/issues/620)) ([1dc2ba4](https://github.com/uplbtools/room-tba/commit/1dc2ba4b7638009dda129d37aeb2c9433c25ddba))

# [1.40.0](https://github.com/uplbtools/room-tba/compare/v1.39.0...v1.40.0) (2026-07-09)

### Features

- **planner:** wrap full course title + show change-of-matriculation date ([#618](https://github.com/uplbtools/room-tba/issues/618)) ([c19f455](https://github.com/uplbtools/room-tba/commit/c19f4551d3fc26200b598ce5bae14825a8a6b27b))

# [1.39.0](https://github.com/uplbtools/room-tba/compare/v1.38.1...v1.39.0) (2026-07-09)

### Features

- **og:** dynamic per-URL Open Graph images ([#617](https://github.com/uplbtools/room-tba/issues/617)) ([7a7f0e6](https://github.com/uplbtools/room-tba/commit/7a7f0e64efd5ba8a01a2ea8654e2bccfc343b3cc))

## [1.38.1](https://github.com/uplbtools/room-tba/compare/v1.38.0...v1.38.1) (2026-07-09)

### Bug Fixes

- **terms:** pluralize the term-picker class count correctly ([#616](https://github.com/uplbtools/room-tba/issues/616)) ([87bdeac](https://github.com/uplbtools/room-tba/commit/87bdeac6d72cd57fbbd732d5f37c57b1bf7e80ec))

# [1.38.0](https://github.com/uplbtools/room-tba/compare/v1.37.0...v1.38.0) (2026-07-09)

### Features

- **planner:** link lec/lab in list, fix drag label, clarify saving ([#613](https://github.com/uplbtools/room-tba/issues/613)) ([099c234](https://github.com/uplbtools/room-tba/commit/099c234c66bbaedfba1c577d374174b00682baea))

# [1.37.0](https://github.com/uplbtools/room-tba/compare/v1.36.1...v1.37.0) (2026-07-09)

### Features

- **help:** reach the "How Room TBA works" guide from the App menu ([#6](https://github.com/uplbtools/room-tba/issues/6)) ([d777691](https://github.com/uplbtools/room-tba/commit/d7776919b1d603e84dd0655bed2635da5cf589b9))

# [1.36.0](https://github.com/uplbtools/room-tba/compare/v1.35.2...v1.36.0) (2026-07-09)

### Features

- **account:** include saved planner plans in the data export ([#2](https://github.com/uplbtools/room-tba/issues/2)) ([ff799af](https://github.com/uplbtools/room-tba/commit/ff799af7feb0b580f3356c935b017dfb9332a867))

# [1.35.2](https://github.com/uplbtools/room-tba/compare/v1.35.1...v1.35.2) (2026-07-09)

### Bug Fixes

- **planner:** tile same-timeslot drag ghosts into columns ([#598](https://github.com/uplbtools/room-tba/issues/598)) ([a8ef8e4](https://github.com/uplbtools/room-tba/commit/a8ef8e41be874efad110b3cfced17c7c32e4c9c9))

# [1.35.1](https://github.com/uplbtools/room-tba/compare/v1.35.0...v1.35.1) (2026-07-09)

### Bug Fixes

- **amis:** import parent lectures embedded in child sections ([#597](https://github.com/uplbtools/room-tba/issues/597)) ([440ef07](https://github.com/uplbtools/room-tba/commit/440ef077e5d921a8f0b3e6ab13feb6d8a98eeb26))

# [1.35.0](https://github.com/uplbtools/room-tba/compare/v1.34.0...v1.35.0) (2026-07-09)

### Bug Fixes

- **planner:** GET /account/plans degrades to empty if the table is absent ([dec1785](https://github.com/uplbtools/room-tba/commit/dec178530cd26f95306b86cb09d18ba877c5a0f7))
- **search:** give the term selector its own row so the AY label fits ([020930b](https://github.com/uplbtools/room-tba/commit/020930b51655a8dabc8bc8a5b71d61e3e0b9bb31))

### Features

- **planner:** persist plans to the signed-in account ([#2](https://github.com/uplbtools/room-tba/issues/2)) ([57713d6](https://github.com/uplbtools/room-tba/commit/57713d631be3699e22f49ecbcfe749a616f916f9))

# [1.34.0](https://github.com/uplbtools/room-tba/compare/v1.33.1...v1.34.0) (2026-07-08)

### Bug Fixes

- **room:** show a lab/recit's parent lecture even when it's in another room ([2610267](https://github.com/uplbtools/room-tba/commit/26102670f76472280ce34d17f1492106f939e74c))
- **term:** show academic year in the term selector ("1st sem AY 2026 - 2027") ([cb74284](https://github.com/uplbtools/room-tba/commit/cb742848d1fe2787ad7691690d0f2469d7576ec9))

### Features

- **map:** toggle org/office and place pin layers from the legend ([#18](https://github.com/uplbtools/room-tba/issues/18)b) ([5e9e153](https://github.com/uplbtools/room-tba/commit/5e9e153e8144af3166d167d0d818553b3a43b6cb)), closes [#18b](https://github.com/uplbtools/room-tba/issues/18b)
- **review:** initials avatars for contributors in the review queue ([#7](https://github.com/uplbtools/room-tba/issues/7)) ([0302da5](https://github.com/uplbtools/room-tba/commit/0302da51b7001dc8d6accf8ccf92a1e371234aff))

# [1.33.1](https://github.com/uplbtools/room-tba/compare/v1.33.0...v1.33.1) (2026-07-08)

### Bug Fixes

- **planner:** refetch alternatives when a course is added ([#592](https://github.com/uplbtools/room-tba/issues/592)) ([171a2f0](https://github.com/uplbtools/room-tba/commit/171a2f02b12d23ef7313d5eed613bf395a80866e))

# [1.33.0](https://github.com/uplbtools/room-tba/compare/v1.32.3...v1.33.0) (2026-07-08)

### Features

- **mobile:** drag the details sheet handle to expand/collapse ([#4](https://github.com/uplbtools/room-tba/issues/4)) ([c4e6441](https://github.com/uplbtools/room-tba/commit/c4e6441d3d81340c9c8af41aa3b67ecc9c82927f))

# [1.32.3](https://github.com/uplbtools/room-tba/compare/v1.32.2...v1.32.3) (2026-07-08)

### Bug Fixes

- **pwa:** denylist /planner (and siblings) with query strings ([#588](https://github.com/uplbtools/room-tba/issues/588)) ([eb3feb6](https://github.com/uplbtools/room-tba/commit/eb3feb60430ea1049eeb7fb0dda77aa11b9f3241))

# [1.32.2](https://github.com/uplbtools/room-tba/compare/v1.32.1...v1.32.2) (2026-07-08)

### Bug Fixes

- **update:** show the installed version, not a stale changelog version ([683218a](https://github.com/uplbtools/room-tba/commit/683218ab5f0117332d6c2a805b4097da17d629d4))

# [1.32.1](https://github.com/uplbtools/room-tba/compare/v1.32.0...v1.32.1) (2026-07-08)

### Bug Fixes

- **planner:** pass island props explicitly so /planner opens in prod ([#585](https://github.com/uplbtools/room-tba/issues/585)) ([08708d5](https://github.com/uplbtools/room-tba/commit/08708d532191f9c6cd1ed204db3915da380ea69f))

# [1.32.0](https://github.com/uplbtools/room-tba/compare/v1.31.3...v1.32.0) (2026-07-08)

### Features

- **review:** open the pending-review queue in a modal ([#10](https://github.com/uplbtools/room-tba/issues/10)) ([55cc07d](https://github.com/uplbtools/room-tba/commit/55cc07d24f63a513c2e11134c4c748e590b5cb22)), closes [#9](https://github.com/uplbtools/room-tba/issues/9)

# [1.31.3](https://github.com/uplbtools/room-tba/compare/v1.31.2...v1.31.3) (2026-07-08)

### Bug Fixes

- **offerings:** link recits (and any child section) to their parent lecture ([29c2ffa](https://github.com/uplbtools/room-tba/commit/29c2ffa51e456e4b1e83316bad5a1a956f1787c2))

# [1.31.2](https://github.com/uplbtools/room-tba/compare/v1.31.1...v1.31.2) (2026-07-08)

### Bug Fixes

- **update:** show changelog + confirm before reloading; open changelog anytime ([feb3beb](https://github.com/uplbtools/room-tba/commit/feb3bebc5d39de17f60df541a3f812710c45a9f8))

# [1.31.1](https://github.com/uplbtools/room-tba/compare/v1.31.0...v1.31.1) (2026-07-08)

### Bug Fixes

- **offline-maps:** keep the popover inside the viewport ([#576](https://github.com/uplbtools/room-tba/issues/576)) ([35c68f4](https://github.com/uplbtools/room-tba/commit/35c68f4f627b5f814a4a138b137a8f1fbd10f599))

# [1.31.0](https://github.com/uplbtools/room-tba/compare/v1.30.0...v1.31.0) (2026-07-08)

### Features

- **planner:** reflect planner open state in the /planner URL ([#575](https://github.com/uplbtools/room-tba/issues/575)) ([2217780](https://github.com/uplbtools/room-tba/commit/2217780bfeb3920586d1985e041dbf72a6fc1e17))

# [1.30.0](https://github.com/uplbtools/room-tba/compare/v1.29.2...v1.30.0) (2026-07-08)

### Features

- **review:** batch-approve selected proposals ([#9](https://github.com/uplbtools/room-tba/issues/9)) ([6d9a53f](https://github.com/uplbtools/room-tba/commit/6d9a53f914220b37643f4842d0b30290e7fd4fa2))

# [1.29.2](https://github.com/uplbtools/room-tba/compare/v1.29.1...v1.29.2) (2026-07-08)

### Bug Fixes

- **entry:** read one-shot URL params before child components strip them ([a8e496c](https://github.com/uplbtools/room-tba/commit/a8e496cdb9a41bd5d65a4de27ef2eef08979b830))

# [1.29.1](https://github.com/uplbtools/room-tba/compare/v1.29.0...v1.29.1) (2026-07-08)

### Bug Fixes

- **planner:** exclude /planner from PWA navigate fallback ([#569](https://github.com/uplbtools/room-tba/issues/569)) ([154b30d](https://github.com/uplbtools/room-tba/commit/154b30d2226af0ef5a229d345ebdaf9dc0c60cef))

# [1.29.0](https://github.com/uplbtools/room-tba/compare/v1.28.0...v1.29.0) (2026-07-08)

### Features

- **offline:** include orgs/places in the offline directory download ([55ddbb7](https://github.com/uplbtools/room-tba/commit/55ddbb70ca8b05f2b3eab79a91dca94bb46a7ba3))

# [1.28.0](https://github.com/uplbtools/room-tba/compare/v1.27.0...v1.28.0) (2026-07-08)

### Features

- **directory:** make places (POIs) searchable ([b86464e](https://github.com/uplbtools/room-tba/commit/b86464efd30edb4377bef1c27f3d4e4024f6a62e))

# [1.27.0](https://github.com/uplbtools/room-tba/compare/v1.26.0...v1.27.0) (2026-07-08)

### Features

- **directory:** browsable + searchable campus orgs/offices directory ([#14](https://github.com/uplbtools/room-tba/issues/14)) ([4a1dfd6](https://github.com/uplbtools/room-tba/commit/4a1dfd68b8c0855d91682c9b354855809ce4a9ba)), closes [#537](https://github.com/uplbtools/room-tba/issues/537)

# [1.26.0](https://github.com/uplbtools/room-tba/compare/v1.25.0...v1.26.0) (2026-07-08)

### Bug Fixes

- **copy:** clearer, slop-free labels across planner, search, landing ([2f99baa](https://github.com/uplbtools/room-tba/commit/2f99baa9266f449c7451a43c6d148afdd498c41d)), closes [#1](https://github.com/uplbtools/room-tba/issues/1) [#3](https://github.com/uplbtools/room-tba/issues/3) [#5](https://github.com/uplbtools/room-tba/issues/5) [#8](https://github.com/uplbtools/room-tba/issues/8)
- **e2e-reset:** apply E2E migrations in numeric order ([52e3f94](https://github.com/uplbtools/room-tba/commit/52e3f94993e859cf2744d1811354983d7fc9df3f))
- **map,e2e:** drop past events from the map; fix entity-page test timing ([65336ba](https://github.com/uplbtools/room-tba/commit/65336ba83b9b277c43baaf17a4a2c1c217bc00ff)), closes [#17](https://github.com/uplbtools/room-tba/issues/17)
- **offline-maps:** open popover without dismissing the parent App menu ([39418f5](https://github.com/uplbtools/room-tba/commit/39418f50793f10da8b9dd959c12818b852006141))
- **planner:** one section per course instead of stacking labs ([5976a46](https://github.com/uplbtools/room-tba/commit/5976a46c3474bfe261bf45d1eef72652be07bcec)), closes [#13](https://github.com/uplbtools/room-tba/issues/13)
- **planner:** replaceCourse must not bail when no plan exists yet ([58798b8](https://github.com/uplbtools/room-tba/commit/58798b8e98be300ee62f6b0b9d198d5282a41901)), closes [#13](https://github.com/uplbtools/room-tba/issues/13)
- **search,url-sync,amis:** green URL-sync e2e + schedule fallback ([d8776a5](https://github.com/uplbtools/room-tba/commit/d8776a5ab4e552bf6cdb9f26d55ab33a1d98df73)), closes [#12](https://github.com/uplbtools/room-tba/issues/12)

### Features

- **loading:** blurred campus backdrop instead of a flat white loading screen ([819acc3](https://github.com/uplbtools/room-tba/commit/819acc35c4daaf92149a35939dadab4e42b116e6)), closes [#19](https://github.com/uplbtools/room-tba/issues/19)

# [1.25.0](https://github.com/uplbtools/room-tba/compare/v1.24.0...v1.25.0) (2026-07-08)

### Bug Fixes

- **leaderboard:** drop bot-key auth gate on public read endpoint ([5099337](https://github.com/uplbtools/room-tba/commit/509933703240d60234af6d7b4b6a66e36cd093c0))
- **leaderboard:** return a JSON 500 instead of an unhandled throw ([ef80145](https://github.com/uplbtools/room-tba/commit/ef8014530896d68661ef21ed207f537254dd01ff))
- **planner:** render Thursday classes and lectures for uppercase day tokens ([3e85203](https://github.com/uplbtools/room-tba/commit/3e85203884b2952568bf8b9caff427af10f8fc34))
- **planner:** sync term selector to global state, replace native delete confirm ([18edfbd](https://github.com/uplbtools/room-tba/commit/18edfbdb4c63e034439950893718d5c5975438e6))
- **search:** render campus browse chips in the default (unfocused) state ([87cbc4c](https://github.com/uplbtools/room-tba/commit/87cbc4c269320746fd94da443637498ea444d8db))
- **search:** restore the map term selector removed by the search restructure ([b7ad884](https://github.com/uplbtools/room-tba/commit/b7ad8847797c97626f54cbf8354260205b43c543))
- **status-bar:** restore editor sign-in action dropped by index shift ([9101bac](https://github.com/uplbtools/room-tba/commit/9101bacc17b6a43d458dfba71f65793a7f9e4f42))
- **status-bar:** widen StatusBarLinkGroups onAction to the full action-id union ([7f960cf](https://github.com/uplbtools/room-tba/commit/7f960cfee028b2b63c57f7b3534bcc44801788b1))

### Features

- **buildings:** let a building be both admin and a class venue ([5b669eb](https://github.com/uplbtools/room-tba/commit/5b669eb61a2fce6416689301c843bda167fcf413))
- **leaderboard:** medal + avatar leaderboard panel redesign ([6723fae](https://github.com/uplbtools/room-tba/commit/6723fae53993a5b7ae3627c2e2ba268bb1a574a8))
- **search:** pin Planner as an always-visible chip ([c33ff70](https://github.com/uplbtools/room-tba/commit/c33ff70e6b87fe53e40c0d455666a6706e80c6f8))
- **status-bar:** compact status pill and de-sprawled bottom bar ([42a965f](https://github.com/uplbtools/room-tba/commit/42a965f534bd725a8b025f87028a5c457521921a))

# [1.24.0](https://github.com/uplbtools/room-tba/compare/v1.23.2...v1.24.0) (2026-07-08)

### Bug Fixes

- **places:** await getPlaceById in updatePlace fallback for consistency ([b173ecb](https://github.com/uplbtools/room-tba/commit/b173ecb41057ed02d18bfc07ea7cf1c515aa92fb))

### Features

- **orgs:** admin + crowdsource backend for organizations ([#537](https://github.com/uplbtools/room-tba/issues/537) Phase 3) ([d754425](https://github.com/uplbtools/room-tba/commit/d75442533b2f43415f835db1e7a7a357a942279d))
- **orgs:** admin create/update API routes for organizations ([#537](https://github.com/uplbtools/room-tba/issues/537) Phase 3) ([7ffe2aa](https://github.com/uplbtools/room-tba/commit/7ffe2aa1c23ab4a4ee713820d973fbba34d922ac))
- **orgs:** map pins, detail panel, building reverse-lookup ([#537](https://github.com/uplbtools/room-tba/issues/537) Phase 3) ([a0f8cc2](https://github.com/uplbtools/room-tba/commit/a0f8cc2b1dddef4cb22ba703c28a7247a9e4fc8f))
- **orgs:** organization/office directory data foundation ([#537](https://github.com/uplbtools/room-tba/issues/537) Phase 3) ([5b7ccd7](https://github.com/uplbtools/room-tba/commit/5b7ccd75f484e2c42b2caa610f0ea2018a3b26be))
- **places:** crowdsourced create/update via proposals ([#537](https://github.com/uplbtools/room-tba/issues/537) Phase 2) ([7d30c17](https://github.com/uplbtools/room-tba/commit/7d30c17f42e622d61fda905d057d8b6dc27362c0))
- **places:** inline editor in PlaceResult ([#537](https://github.com/uplbtools/room-tba/issues/537) Phase 2 complete) ([0c0e142](https://github.com/uplbtools/room-tba/commit/0c0e142b3afea83616d280e96942e7581b8f4c92))
- **places:** map pins + detail panel ([#537](https://github.com/uplbtools/room-tba/issues/537) Phase 2) ([12580e1](https://github.com/uplbtools/room-tba/commit/12580e12f7a04b56e8996143ce8b3e9b232f5c5c))
- **places:** POI entity data layer + API ([#537](https://github.com/uplbtools/room-tba/issues/537) Phase 2) ([6d00dd5](https://github.com/uplbtools/room-tba/commit/6d00dd5953ccce6020c410a3fbd8eeb03dd62286))
- **places:** sync orchestration + context wiring ([#537](https://github.com/uplbtools/room-tba/issues/537) Phase 2) ([863d766](https://github.com/uplbtools/room-tba/commit/863d766e02725aa1f5bbd9357bfa0c4e8b3b3ee8))
- **rooms:** room purpose categories ([#537](https://github.com/uplbtools/room-tba/issues/537) Phase 1) ([3a98410](https://github.com/uplbtools/room-tba/commit/3a98410aef34eec91449b7a817c84d0162bc2302))

# [1.23.2](https://github.com/uplbtools/room-tba/compare/v1.23.1...v1.23.2) (2026-07-08)

### Bug Fixes

- remove automatic opening of suggestions when opened ([731ae56](https://github.com/uplbtools/room-tba/commit/731ae565a7cfc6e2343d63ff673e94ad3b12ce32))

# [1.23.1](https://github.com/uplbtools/room-tba/compare/v1.23.0...v1.23.1) (2026-07-08)

### Bug Fixes

- scrolling bug in planner squishes list ([3b9a000](https://github.com/uplbtools/room-tba/commit/3b9a0004b82486ca8f6241499296de67ab05d7e8))
- update onMount import which causes prod error ([526046f](https://github.com/uplbtools/room-tba/commit/526046fcd670294f3ddb0e7797dbf06ed8cdab6f)), closes [#519](https://github.com/uplbtools/room-tba/issues/519)

# [1.23.0](https://github.com/uplbtools/room-tba/compare/v1.22.0...v1.23.0) (2026-07-07)

### Bug Fixes

- **e2e:** unbreak post-[#503](https://github.com/uplbtools/room-tba/issues/503) e2e suite — boot races and buried drawer handle ([#531](https://github.com/uplbtools/room-tba/issues/531)) ([9aaf672](https://github.com/uplbtools/room-tba/commit/9aaf672e4d973fc63296e6a17536ab24b7b80e5c))
- **security:** harden account tokens, sessions, and review flows ([#529](https://github.com/uplbtools/room-tba/issues/529)) ([b64ed8f](https://github.com/uplbtools/room-tba/commit/b64ed8fd313d925a029e947d34583d532dc06ef3)), closes [#admin-login-error](https://github.com/uplbtools/room-tba/issues/admin-login-error)

### Features

- **planner:** core plan model, conflicts, share codec, ICS, store ([#504](https://github.com/uplbtools/room-tba/issues/504)) ([86e3e69](https://github.com/uplbtools/room-tba/commit/86e3e69cbe2532cec31b0bd0524505cbd3df110a))
- **planner:** course planner UI — grid, share links, finals, ICS export ([#505](https://github.com/uplbtools/room-tba/issues/505)) ([b9a91e9](https://github.com/uplbtools/room-tba/commit/b9a91e91ff9194b6f8a6883616790792c1b15ecc)), closes [#506](https://github.com/uplbtools/room-tba/issues/506)

# [1.21.0](https://github.com/uplbtools/room-tba/compare/v1.20.0...v1.21.0) (2026-07-03)

### Features

- **community:** Messenger role links and brand icons ([#217](https://github.com/uplbtools/room-tba/issues/217), [#406](https://github.com/uplbtools/room-tba/issues/406)) ([8b21958](https://github.com/uplbtools/room-tba/commit/8b21958f7b16851aa994e58eb097414eab0740fa))
- **notifications:** emit proposal.reviewed on admin approve/reject/changes ([#464](https://github.com/uplbtools/room-tba/issues/464)) ([369a52e](https://github.com/uplbtools/room-tba/commit/369a52e328696a77dacb9588f5038e97ec913856)), closes [#222](https://github.com/uplbtools/room-tba/issues/222)

# [1.17.1](https://github.com/uplbtools/room-tba/compare/v1.17.0...v1.17.1) (2026-06-29)

### Bug Fixes

- **store:** compile runes module as index.svelte.ts ([67acd53](https://github.com/uplbtools/room-tba/commit/67acd535a9410e94c44625bb824dc23131c45ecf)), closes [#295](https://github.com/uplbtools/room-tba/issues/295)

# [1.17.0](https://github.com/uplbtools/room-tba/compare/v1.16.0...v1.17.0) (2026-06-29)

### Bug Fixes

- **ci:** restore semantic-release npmPublish false and drop git plugin ([61f2f9a](https://github.com/uplbtools/room-tba/commit/61f2f9ace2667b361f649166ee86465f1fa6c7d8)), closes [#357](https://github.com/uplbtools/room-tba/issues/357)
- **ui:** repair store split build and overlay click regressions ([625949e](https://github.com/uplbtools/room-tba/commit/625949e6cfb8e48e640c78f852e7c004f09b1f70))
- **ui:** restore browse modal chips, drawer layout, event action row ([#339](https://github.com/uplbtools/room-tba/issues/339) [#319](https://github.com/uplbtools/room-tba/issues/319)) ([#369](https://github.com/uplbtools/room-tba/issues/369)) ([47bfeea](https://github.com/uplbtools/room-tba/commit/47bfeea574ade89ef0f95b699b8f205b47f4d6e4))

### Features

- **admin:** entity merge pipeline for buildings, colleges, divisions, dorms ([50a1dca](https://github.com/uplbtools/room-tba/commit/50a1dca4b1d82f8da330b7766450671886d6cc84)), closes [#273](https://github.com/uplbtools/room-tba/issues/273) [#273](https://github.com/uplbtools/room-tba/issues/273)
- **batch:** 10 medium/high-priority tickets — deps, sync, admin, docs ([#365](https://github.com/uplbtools/room-tba/issues/365)) ([67943be](https://github.com/uplbtools/room-tba/commit/67943be064c014cd5c81afe2c5d129526bf0fb96)), closes [medium/hi#priority](https://github.com/medium/hi/issues/priority) [#281](https://github.com/uplbtools/room-tba/issues/281) [#229](https://github.com/uplbtools/room-tba/issues/229) [#216](https://github.com/uplbtools/room-tba/issues/216) [#161](https://github.com/uplbtools/room-tba/issues/161) [#281](https://github.com/uplbtools/room-tba/issues/281) [#229](https://github.com/uplbtools/room-tba/issues/229) [#216](https://github.com/uplbtools/room-tba/issues/216) [#161](https://github.com/uplbtools/room-tba/issues/161) [#283](https://github.com/uplbtools/room-tba/issues/283) [#285](https://github.com/uplbtools/room-tba/issues/285) [#332](https://github.com/uplbtools/room-tba/issues/332) [#333](https://github.com/uplbtools/room-tba/issues/333) [#334](https://github.com/uplbtools/room-tba/issues/334) [#341](https://github.com/uplbtools/room-tba/issues/341) [#169](https://github.com/uplbtools/room-tba/issues/169) [#231](https://github.com/uplbtools/room-tba/issues/231) [#205](https://github.com/uplbtools/room-tba/issues/205) [#231](https://github.com/uplbtools/room-tba/issues/231) [#205](https://github.com/uplbtools/room-tba/issues/205) [#155](https://github.com/uplbtools/room-tba/issues/155)
- **batch:** 10 small tickets — telemetry, schedule, middleware, stacking, tests ([#363](https://github.com/uplbtools/room-tba/issues/363)) ([633bce5](https://github.com/uplbtools/room-tba/commit/633bce5452fe22ce47549f2d76bb8145a5738c53)), closes [#237](https://github.com/uplbtools/room-tba/issues/237) [#241](https://github.com/uplbtools/room-tba/issues/241) [#302](https://github.com/uplbtools/room-tba/issues/302) [#270](https://github.com/uplbtools/room-tba/issues/270) [#241](https://github.com/uplbtools/room-tba/issues/241) [#302](https://github.com/uplbtools/room-tba/issues/302) [#313](https://github.com/uplbtools/room-tba/issues/313) [#270](https://github.com/uplbtools/room-tba/issues/270) [#247](https://github.com/uplbtools/room-tba/issues/247) [#263](https://github.com/uplbtools/room-tba/issues/263) [#247](https://github.com/uplbtools/room-tba/issues/247) [#263](https://github.com/uplbtools/room-tba/issues/263)
- **batch:** 15 issues — hover preview, build cache, merge pipeline, campus partners, dark mode, contributor profiles, dev credits, class refresh, events, visual pass, editor pins, proposals ([#388](https://github.com/uplbtools/room-tba/issues/388)) ([24c985f](https://github.com/uplbtools/room-tba/commit/24c985f83114ee7a42eed0584b178d25a75aa573)), closes [#288](https://github.com/uplbtools/room-tba/issues/288) [#331](https://github.com/uplbtools/room-tba/issues/331) [#273](https://github.com/uplbtools/room-tba/issues/273) [#257](https://github.com/uplbtools/room-tba/issues/257) [#264](https://github.com/uplbtools/room-tba/issues/264) [#248](https://github.com/uplbtools/room-tba/issues/248) [#381](https://github.com/uplbtools/room-tba/issues/381) [#310](https://github.com/uplbtools/room-tba/issues/310) [#275](https://github.com/uplbtools/room-tba/issues/275) [#274](https://github.com/uplbtools/room-tba/issues/274) [#287](https://github.com/uplbtools/room-tba/issues/287) [#254](https://github.com/uplbtools/room-tba/issues/254) [#247](https://github.com/uplbtools/room-tba/issues/247) [#238](https://github.com/uplbtools/room-tba/issues/238) [#255](https://github.com/uplbtools/room-tba/issues/255)
- **batch:** 5 small tickets — pin validation, schedule theme, PWA install, changelog, offline ([#354](https://github.com/uplbtools/room-tba/issues/354)) ([0f0e027](https://github.com/uplbtools/room-tba/commit/0f0e027866a32aa4823ad0d2fd0e2687e13fce7a)), closes [#283](https://github.com/uplbtools/room-tba/issues/283) [#240](https://github.com/uplbtools/room-tba/issues/240) [#213](https://github.com/uplbtools/room-tba/issues/213) [#212](https://github.com/uplbtools/room-tba/issues/212) [#101](https://github.com/uplbtools/room-tba/issues/101)
- **batch:** class browse, ops guards, sync, aliases, backup ([#367](https://github.com/uplbtools/room-tba/issues/367)) ([0aefc94](https://github.com/uplbtools/room-tba/commit/0aefc94b965c8da22861463e411c6f1f6bfbba57)), closes [#281](https://github.com/uplbtools/room-tba/issues/281) [#229](https://github.com/uplbtools/room-tba/issues/229) [#216](https://github.com/uplbtools/room-tba/issues/216) [#161](https://github.com/uplbtools/room-tba/issues/161) [#281](https://github.com/uplbtools/room-tba/issues/281) [#229](https://github.com/uplbtools/room-tba/issues/229) [#216](https://github.com/uplbtools/room-tba/issues/216) [#161](https://github.com/uplbtools/room-tba/issues/161) [#283](https://github.com/uplbtools/room-tba/issues/283) [#285](https://github.com/uplbtools/room-tba/issues/285) [#332](https://github.com/uplbtools/room-tba/issues/332) [#333](https://github.com/uplbtools/room-tba/issues/333) [#334](https://github.com/uplbtools/room-tba/issues/334) [#341](https://github.com/uplbtools/room-tba/issues/341) [#169](https://github.com/uplbtools/room-tba/issues/169) [#231](https://github.com/uplbtools/room-tba/issues/231) [#205](https://github.com/uplbtools/room-tba/issues/205) [#231](https://github.com/uplbtools/room-tba/issues/231) [#205](https://github.com/uplbtools/room-tba/issues/205) [#155](https://github.com/uplbtools/room-tba/issues/155) [#155](https://github.com/uplbtools/room-tba/issues/155)
- **contributor-progress:** building and room completeness dashboard ([#315](https://github.com/uplbtools/room-tba/issues/315)) ([282098a](https://github.com/uplbtools/room-tba/commit/282098a28e481c05db225ce62ec800a4536c59f6))
- **final-exams:** viewer, schema, import, and room panel ([#327](https://github.com/uplbtools/room-tba/issues/327)) ([b87f110](https://github.com/uplbtools/room-tba/commit/b87f110d1eed1279c8c80e7adea0a327c7b83547))
- **opt:** seamless bootstrap, offline toasts, latency health, perf spot-check ([#336](https://github.com/uplbtools/room-tba/issues/336) [#101](https://github.com/uplbtools/room-tba/issues/101) [#313](https://github.com/uplbtools/room-tba/issues/313) [#263](https://github.com/uplbtools/room-tba/issues/263)) ([#372](https://github.com/uplbtools/room-tba/issues/372)) ([f5063ba](https://github.com/uplbtools/room-tba/commit/f5063baa34f1b736fa8ef1157d7fbb1e29493810))
- **opt:** seamless bootstrap, offline toasts, latency health, perf spot-check ([#336](https://github.com/uplbtools/room-tba/issues/336) [#101](https://github.com/uplbtools/room-tba/issues/101) [#313](https://github.com/uplbtools/room-tba/issues/313) [#263](https://github.com/uplbtools/room-tba/issues/263)) ([#372](https://github.com/uplbtools/room-tba/issues/372)) ([#373](https://github.com/uplbtools/room-tba/issues/373)) ([ee225e7](https://github.com/uplbtools/room-tba/commit/ee225e775796bc4c350c30e899bc2ee9cd71c39a))
- **schedule-route:** import personal schedule and multi-stop routing ([#329](https://github.com/uplbtools/room-tba/issues/329)) ([c0205c7](https://github.com/uplbtools/room-tba/commit/c0205c7a81e3450a25f9271f03d94a598e19be78))
- **ui:** overlay stacking, PWA guards, changelog overview ([#302](https://github.com/uplbtools/room-tba/issues/302), [#321](https://github.com/uplbtools/room-tba/issues/321)-323, [#212](https://github.com/uplbtools/room-tba/issues/212)) ([f4a0c8b](https://github.com/uplbtools/room-tba/commit/f4a0c8b42160f394cf333e0943061d4c61f4a7df)), closes [#321-323](https://github.com/uplbtools/room-tba/issues/321-323) [#322](https://github.com/uplbtools/room-tba/issues/322) [#323](https://github.com/uplbtools/room-tba/issues/323)

# [1.16.0](https://github.com/uplbtools/room-tba/compare/v1.15.0...v1.16.0) (2026-06-29)

### Features

- **batch:** 5 small tickets — pin validation, schedule theme, PWA install, changelog, offline ([#354](https://github.com/uplbtools/room-tba/issues/354)) ([#355](https://github.com/uplbtools/room-tba/issues/355)) ([89969c1](https://github.com/uplbtools/room-tba/commit/89969c169795f0880a1ea4f92a753ea5d9adb9c7)), closes [#283](https://github.com/uplbtools/room-tba/issues/283) [#240](https://github.com/uplbtools/room-tba/issues/240) [#213](https://github.com/uplbtools/room-tba/issues/213) [#212](https://github.com/uplbtools/room-tba/issues/212) [#101](https://github.com/uplbtools/room-tba/issues/101)

# [1.15.0](https://github.com/uplbtools/room-tba/compare/v1.14.0...v1.15.0) (2026-06-29)

### Features

- **ui:** sync copy, action chips, LEC/LAB grouping ([#338](https://github.com/uplbtools/room-tba/issues/338), [#319](https://github.com/uplbtools/room-tba/issues/319), [#301](https://github.com/uplbtools/room-tba/issues/301)) ([ec503e5](https://github.com/uplbtools/room-tba/commit/ec503e53fc6d698dd7f5cd9f0d67dac86fb91504))

# [1.14.0](https://github.com/uplbtools/room-tba/compare/v1.13.1...v1.14.0) (2026-06-29)

### Bug Fixes

- **pwa:** load legal pages outside fallback ([5571e79](https://github.com/uplbtools/room-tba/commit/5571e7939f0e58e430bf2c6cdc602c344ab6e601))
- **schedule:** bind canvas element ref instead of getElementById ([8738719](https://github.com/uplbtools/room-tba/commit/873871910ad2b27243414c072b17e1dd221adb76)), closes [#330](https://github.com/uplbtools/room-tba/issues/330)
- **search:** make recent search remove button work ([28454da](https://github.com/uplbtools/room-tba/commit/28454da4b209c8b4a2d55c60b6f0c1c52b36d764)), closes [#326](https://github.com/uplbtools/room-tba/issues/326)
- **ui:** close jeepney stop panel when query changes ([ff86769](https://github.com/uplbtools/room-tba/commit/ff86769d771ada9ece6d6913c87562f24df333a7)), closes [#324](https://github.com/uplbtools/room-tba/issues/324)
- **ux:** open Contributors on Campus team tab ([dae07dd](https://github.com/uplbtools/room-tba/commit/dae07dd0cb4e16bc365ca13e98a3513baf4f5c40)), closes [#320](https://github.com/uplbtools/room-tba/issues/320)

### Features

- **batch:** 5 small tickets — refresh, class counts, transit exclusivity, stop panel, z-index fix ([#344](https://github.com/uplbtools/room-tba/issues/344)) ([6b8eb45](https://github.com/uplbtools/room-tba/commit/6b8eb4583e9d4fb353b4392160fd722d5ce16aa9)), closes [#340](https://github.com/uplbtools/room-tba/issues/340) [#337](https://github.com/uplbtools/room-tba/issues/337) [#342](https://github.com/uplbtools/room-tba/issues/342) [#324](https://github.com/uplbtools/room-tba/issues/324) [#339](https://github.com/uplbtools/room-tba/issues/339)

# [1.13.1](https://github.com/uplbtools/room-tba/compare/v1.13.0...v1.13.1) (2026-06-28)

### Bug Fixes

- **amis:** correct CRS term IDs and harden import pipeline ([a93b89e](https://github.com/uplbtools/room-tba/commit/a93b89ee472e820e522105184ee1451cb4582555))

# [1.13.0](https://github.com/uplbtools/room-tba/compare/v1.12.0...v1.13.0) (2026-06-28)

### Bug Fixes

- **copy:** repair terms typos and finish em-dash cleanup ([bf3ae16](https://github.com/uplbtools/room-tba/commit/bf3ae1655d7cdf30a492158d2def128384812f25))
- **map:** tighten map chrome layout and mobile panel exclusivity ([8a3974e](https://github.com/uplbtools/room-tba/commit/8a3974e71119f5ef75281b420c3f91b6ec58f561))
- **ui:** improve entity detail panels on mobile and narrow widths ([70e511e](https://github.com/uplbtools/room-tba/commit/70e511e061e1ea3ac4e1a816accf8bcff8baaddf))
- **ui:** keep term selector visible in map edit mode ([5229493](https://github.com/uplbtools/room-tba/commit/5229493c0b5c4f0b1d8bfea0e6cb51bc22898f6f))

### Features

- AMIS class import, term calendar, and map UI fixes ([#314](https://github.com/uplbtools/room-tba/issues/314)) ([7ec9f02](https://github.com/uplbtools/room-tba/commit/7ec9f02d1ef9b2d9360330d45924f10a2fb5d597))
- **amis:** add import pipeline with sanitized local cache ([b046501](https://github.com/uplbtools/room-tba/commit/b04650146fd035435430e94edf10ffcd53a5b090))
- **db:** add term calendar migrations and midyear fixes ([9b2778f](https://github.com/uplbtools/room-tba/commit/9b2778f7f737ecc2058141cfbe5f7b01ab14f9ec))
- **ui:** polish term selector and add jeepney stop modal ([1684b13](https://github.com/uplbtools/room-tba/commit/1684b136852a5e75855347f137162ee32ab8821e))
- **ui:** sync term selection through URLs and static entity pages ([4a45d10](https://github.com/uplbtools/room-tba/commit/4a45d10f24e99fe8587f1cb20441691fb39a70c0))

# [1.12.0](https://github.com/uplbtools/room-tba/compare/v1.11.0...v1.12.0) (2026-06-28)

### Features

- **chrome:** legal pages, community links, and status bar rework ([#303](https://github.com/uplbtools/room-tba/issues/303)) ([39ace06](https://github.com/uplbtools/room-tba/commit/39ace060a779c054dab089443774837200b70e36))

# [1.11.0](https://github.com/uplbtools/room-tba/compare/v1.10.0...v1.11.0) (2026-06-28)

### Bug Fixes

- **a11y:** fix clipped focus rings and unify action chip hovers ([07ff6cb](https://github.com/uplbtools/room-tba/commit/07ff6cbb3ab1559b7bad3b67c14fd9cb239ce71d))
- **a11y:** improve map UI accessibility for dialogs and panels ([e4c3c21](https://github.com/uplbtools/room-tba/commit/e4c3c213a3b566fdd3dd4e66005cbe2b46250d6f))
- **contributor:** hide event propose name field until propose is clicked ([865c220](https://github.com/uplbtools/room-tba/commit/865c2208e5110366c8753d038f5244116a0cf6cd))
- **dorms:** harden amenity parsing for quoted Postgres arrays ([224f07d](https://github.com/uplbtools/room-tba/commit/224f07d0004c5114752470dd3005674065e1e7eb))
- **dorms:** strip quote wrappers from amenity chips ([d5cc921](https://github.com/uplbtools/room-tba/commit/d5cc92150235dca13479727193124d88ec76d1f3))
- **map-chrome:** clarify status bar directions progress and catalog date ([e999233](https://github.com/uplbtools/room-tba/commit/e9992333b89b8255ef3260a15878a9832cf82ac3))
- **map-chrome:** collapse status bar details by default on narrow layouts ([1206df4](https://github.com/uplbtools/room-tba/commit/1206df4a533960002b82f7f5cf96001f67900e72))
- **map-chrome:** fix attribution expand lifting FABs and dedupe editor entry ([11a1756](https://github.com/uplbtools/room-tba/commit/11a17560ec27c87758a5f70fdbd729090221af1d))
- **map-chrome:** fix bottom gradient leaking map pixels ([4e8b549](https://github.com/uplbtools/room-tba/commit/4e8b549e2d479528e02c477bae2997790941c890))
- **map-chrome:** fix map tools mode row and restore campus tour toggle ([7578d37](https://github.com/uplbtools/room-tba/commit/7578d37dc320e0d8f00868d276d1eec66ddd669f))
- **map-chrome:** fix map tools panel positioning after motion pass ([a01d04c](https://github.com/uplbtools/room-tba/commit/a01d04c9a2efb9cdf15fbce60c93b5061b3ae258))
- **map-chrome:** fix mobile padding and FAB placement ([848d43b](https://github.com/uplbtools/room-tba/commit/848d43b471b35ca6bdbc8c2469faf85777c1fb09))
- **map-chrome:** prevent editor shelf clip in search chrome ([6b42d0d](https://github.com/uplbtools/room-tba/commit/6b42d0d1884180070411e5123a95860b3f3d0c16))
- **map-chrome:** remove hover-triggered scrollbar from search chip row ([78d1550](https://github.com/uplbtools/room-tba/commit/78d1550777c941062e5c3b4791437970a9cc2ef6))
- **map-chrome:** remove unnecessary horizontal scroll from map tools ([016b1cd](https://github.com/uplbtools/room-tba/commit/016b1cd6ca532fad926f1f808a104b968e73c49b))
- **map-chrome:** restore spacious mobile map tools sheet ([0ab45bb](https://github.com/uplbtools/room-tba/commit/0ab45bbeb9a98e71cbce44e3cdc99ddf59ba134b))
- **map-chrome:** restore two-row expanded status bar with sync transparency ([3aa63d2](https://github.com/uplbtools/room-tba/commit/3aa63d2e38bb4621f35dbedc47af2fc8b57bb46d))
- **map:** align compass icon when map bearing is north ([1c530b1](https://github.com/uplbtools/room-tba/commit/1c530b1227ac429fb0f8267f865c4cc1424b3dea))
- **map:** hide 3D building extrusions in flat 2D view ([5400f15](https://github.com/uplbtools/room-tba/commit/5400f1515d3688b420a68595b66a2ee4211c1143))
- **map:** raise building pins above events and dedupe pin labels ([3d278cb](https://github.com/uplbtools/room-tba/commit/3d278cb62af0989aea2eb14992dccbe8b8869dcb))
- **map:** remove dead campus tour control that broke hydration ([939fc9d](https://github.com/uplbtools/room-tba/commit/939fc9dba8cd42094fc777b47c4f38384102456b))
- **map:** set basemap preset to warm stone not neutral greige ([c6b6dd8](https://github.com/uplbtools/room-tba/commit/c6b6dd85b05926e6d20b2ce5f1c6f2a9786b4802))
- **security:** harden image URL validation and layout observer crash ([9b10199](https://github.com/uplbtools/room-tba/commit/9b1019995cec2b808fa8dabecd989cb3a7f560ef))
- **ui:** dismiss loading shell when hydration fails to start ([b8cd003](https://github.com/uplbtools/room-tba/commit/b8cd003eb107843003932f43adf472c4239fc699))
- **ui:** fix bootstrap loading overlay that never dismisses ([52a7c00](https://github.com/uplbtools/room-tba/commit/52a7c00f97e2c17e3fefaabf6b145899eed585e6))
- **ui:** landing modal tabs and stale events cache on boot ([01a91fa](https://github.com/uplbtools/room-tba/commit/01a91fa00292a1d1e3ea31dbce3909c8558f1056))

### Features

- **api:** add term-aware class queries and GET /api/terms ([9f897c8](https://github.com/uplbtools/room-tba/commit/9f897c8d79bcb5b0715d65d27b25df033bd0b0b9))
- **contributor:** replace Google Forms links with in-app propose flow ([896bbb2](https://github.com/uplbtools/room-tba/commit/896bbb23fda6c115f43e0f0b3066348251be886d))
- **db:** add terms table and seed UPLB semesters ([6d5b82f](https://github.com/uplbtools/room-tba/commit/6d5b82fef27f771d6fe3653935c470874a1f1694))
- **editor:** foundation refactor and map chrome componentization ([8d4cfa4](https://github.com/uplbtools/room-tba/commit/8d4cfa461ab5ad7adac1f0ba749d2e27358dfc86))
- **editor:** move tools to top-bar chip, shelf, and add-to-map modal ([327dd07](https://github.com/uplbtools/room-tba/commit/327dd07da68464ae7d2f31b41058858764c03509))
- **editor:** open dashboard full-screen on mobile ([533e1ff](https://github.com/uplbtools/room-tba/commit/533e1ff789a0233eeec870f9400021e751000170))
- **events:** add Cloudflare R2 image upload for event photos ([a58708b](https://github.com/uplbtools/room-tba/commit/a58708b3bc88c01ea65cb4c2734ad1b5eff7bf74))
- **events:** include campus date in map pin labels ([54edf54](https://github.com/uplbtools/room-tba/commit/54edf541cb2f5b1f6235fbf6901f0aece6a4a3bc))
- **map-chrome:** add functional motion transitions ([c229b2e](https://github.com/uplbtools/room-tba/commit/c229b2ea74b1901271d227739c1ab46ab44ceb57))
- **map-chrome:** unify bottom tray, transit chip, Supabase, and event images ([267e6e9](https://github.com/uplbtools/room-tba/commit/267e6e9d8ca2e5b52a367ddf587a485cbda3adc3))
- **map:** gate auto-rotate behind opt-in and motion policy ([ac3bc81](https://github.com/uplbtools/room-tba/commit/ac3bc81923a27539902fecb156383572b11c3311))
- **map:** sync entity selection to canonical browser URLs ([cec355e](https://github.com/uplbtools/room-tba/commit/cec355e7535ad3891184d04d78c6b6f3214d498a))
- **side-panel:** add copy-link actions for room and dorm panels ([ba5b19d](https://github.com/uplbtools/room-tba/commit/ba5b19d9c4ad8f263004c6e5de382cd4bdc74dc7))
- **store:** add term selection and room class cache ([0b9ec4a](https://github.com/uplbtools/room-tba/commit/0b9ec4af2cec98a0c52243b53e26d9afe5727a7d))
- **ui:** add term selector to expanded status bar ([df119a5](https://github.com/uplbtools/room-tba/commit/df119a577591737cf50d0168851ca3e4dd295ae3))
- **ui:** filter room schedule by active term ([185c83d](https://github.com/uplbtools/room-tba/commit/185c83df13cf23c1a6f23ee839cac0cea4aae9a9))
- **ui:** show loading state while campus data sync is pending ([6626e80](https://github.com/uplbtools/room-tba/commit/6626e8039021e94844dddf842fd0ef3c2ae13917))
- **ui:** show map immediately and sync campus data in background ([902a038](https://github.com/uplbtools/room-tba/commit/902a03830f6d401553c31431b92d57c535d45889))

# [1.10.0](https://github.com/uplbtools/room-tba/compare/v1.9.0...v1.10.0) (2026-06-25)

### Bug Fixes

- **auth:** rename isAdmin store flag to isLoggedIn ([#203](https://github.com/uplbtools/room-tba/issues/203)) ([f18a160](https://github.com/uplbtools/room-tba/commit/f18a160234c85db586a2c565c410a31da3b1eb52))
- **ci:** do not fail release when version sync PR is blocked ([6170b5b](https://github.com/uplbtools/room-tba/commit/6170b5ba44121b9f7d4edde22598554ba866b916))
- **proposals:** harden approval flow, entity checks, and GET access ([#208](https://github.com/uplbtools/room-tba/issues/208)) ([b5e9573](https://github.com/uplbtools/room-tba/commit/b5e957368be5714fd876f453b8aad3b837babb65))
- **pwa:** raise Workbox precache limit for AppRoot bundle ([447212c](https://github.com/uplbtools/room-tba/commit/447212c1bc320773b74d23bb9eadf3e20b8b619f))
- **search:** unblock typing after event selection and stale room fallback ([8e58322](https://github.com/uplbtools/room-tba/commit/8e583228f1a7e085fc838536bff80c6dd38a9f2f))
- **ui:** improve landing modal scroll and backdrop blur ([bdd4944](https://github.com/uplbtools/room-tba/commit/bdd4944d31fac510c3516504fa43efeab5ad9146))

### Features

- **auth:** add multi-user editor sessions and publish role gates ([#203](https://github.com/uplbtools/room-tba/issues/203)) ([a86c3c3](https://github.com/uplbtools/room-tba/commit/a86c3c34e82efe6038cd293671fd517bc2eefed8))
- **db:** add admin_users and edit_proposals schema migrations ([610150c](https://github.com/uplbtools/room-tba/commit/610150c4d26158eefe25347207169ad254e2643b)), closes [#203](https://github.com/uplbtools/room-tba/issues/203) [#208](https://github.com/uplbtools/room-tba/issues/208)
- **editor:** add admin POST routes for direct entity creation ([a0b9246](https://github.com/uplbtools/room-tba/commit/a0b9246bf25e8aa348ecaa19a1c1d0ab4404837a))
- **editor:** add create affordances in publisher shield menu ([e3ad02a](https://github.com/uplbtools/room-tba/commit/e3ad02a13f9edd79ed9571e0e8d1439d34b2df6e))
- **proposals:** add addition proposal store and event placement state ([#208](https://github.com/uplbtools/room-tba/issues/208)) ([b676581](https://github.com/uplbtools/room-tba/commit/b6765817022c7736cc4c4a2801372f4d5359f6f3))
- **proposals:** add admin create helpers for new entities ([#208](https://github.com/uplbtools/room-tba/issues/208)) ([16387e0](https://github.com/uplbtools/room-tba/commit/16387e08888b4a0c37c2e9a810dbe94340f55659))
- **proposals:** add client helpers for create proposals ([#208](https://github.com/uplbtools/room-tba/issues/208)) ([f988fd6](https://github.com/uplbtools/room-tba/commit/f988fd635f89cf4821222451b71ed60b0a1d320f))
- **proposals:** add edit proposal service and API routes ([#208](https://github.com/uplbtools/room-tba/issues/208)) ([cfa62d3](https://github.com/uplbtools/room-tba/commit/cfa62d301ec74281dfbf980832bfafa4ac7e80e4))
- **proposals:** add map UI for proposing new campus entities ([#208](https://github.com/uplbtools/room-tba/issues/208)) ([71239e2](https://github.com/uplbtools/room-tba/commit/71239e2ba509a1679d9754210bad231e71af7bc6))
- **proposals:** add suggest-edit UI, review panel, and map pin proposals ([#208](https://github.com/uplbtools/room-tba/issues/208)) ([30c6d80](https://github.com/uplbtools/room-tba/commit/30c6d80b28238d459de13cbdf01ab9659260aaef))
- **proposals:** support create proposals in service and review UI ([#208](https://github.com/uplbtools/room-tba/issues/208)) ([a600947](https://github.com/uplbtools/room-tba/commit/a600947a88db04b45c07417f1b84f7a51271bb8a))
- **rooms:** detect duplicate names and offer in-app merge ([489da72](https://github.com/uplbtools/room-tba/commit/489da723ef01d04de9d0bb213b0a15158f990952))
- **taxonomy:** link divisions to parent colleges ([e81e509](https://github.com/uplbtools/room-tba/commit/e81e509139cf474ce0dc6bfbd2742234b5b0dd2a))

# [1.9.0](https://github.com/uplbtools/room-tba/compare/v1.8.0...v1.9.0) (2026-06-25)

### Bug Fixes

- **ci:** repair release workflow version read step ([3c18283](https://github.com/uplbtools/room-tba/commit/3c182837748ddea250f91ff74724a03f2b5265dc))
- map attribution chrome and offline alias cache ([#207](https://github.com/uplbtools/room-tba/issues/207) [#155](https://github.com/uplbtools/room-tba/issues/155) follow-ups) ([8b47748](https://github.com/uplbtools/room-tba/commit/8b47748ace8df8268c34f74ce24212decaf4cd57))

### Features

- attribution, SEO, offline fallbacks, and alias search ([#207](https://github.com/uplbtools/room-tba/issues/207) [#128](https://github.com/uplbtools/room-tba/issues/128) [#169](https://github.com/uplbtools/room-tba/issues/169) [#155](https://github.com/uplbtools/room-tba/issues/155)) ([29b702c](https://github.com/uplbtools/room-tba/commit/29b702c9ee7b12ca55afe23ba7639d5316d69a2e))

# [1.8.0](https://github.com/uplbtools/room-tba/compare/v1.7.3...v1.8.0) (2026-06-25)

### Bug Fixes

- **3d:** align Building3DViewer imports with renamed building-3d exports ([8b1ac80](https://github.com/uplbtools/room-tba/commit/8b1ac806f23feea329c0f88d9ce9181c67e0ffc2))
- add actionable error messages and help text to admin login ([667104a](https://github.com/uplbtools/room-tba/commit/667104a221ac2c11cfeb88f0b37a3123709769aa))
- add left join to rooms table ([52bf086](https://github.com/uplbtools/room-tba/commit/52bf08684411ae07aa730b30a95465922a188115))
- add prerender=false to all admin pages ([78c81ff](https://github.com/uplbtools/room-tba/commit/78c81ff197e3d30cac82f87077432b391eca5179))
- add retractable result sidebars ([fbda15e](https://github.com/uplbtools/room-tba/commit/fbda15ecb58f94f73461c5cfb7cd2c5189329b18))
- allow pin selection in edit mode ([e655a98](https://github.com/uplbtools/room-tba/commit/e655a980c11b4f0d4a48e2eaed90add92838af0a))
- cap offline tile prefetch to the source maxzoom ([b9ccbd5](https://github.com/uplbtools/room-tba/commit/b9ccbd51d12d93ad73c2c20652da8a42e119e535))
- **ci:** make semantic-release work with protected main. ([1106651](https://github.com/uplbtools/room-tba/commit/1106651ecf72ae80ada4c6f6524e495165ce5586))
- clean up map UI controls ([3931744](https://github.com/uplbtools/room-tba/commit/39317448dd172c0296382fda4d62148f5c2bacbb))
- commenting code causes parsing error ([6778849](https://github.com/uplbtools/room-tba/commit/6778849ae477705fbfbff966d89f1ea9e67cc744))
- enlarge map control tap targets to 44px on mobile ([d810f53](https://github.com/uplbtools/room-tba/commit/d810f5380723882e5305d817ef4dfd42531980b4))
- filter by map place categories ([b1c3de7](https://github.com/uplbtools/room-tba/commit/b1c3de70afc86a726d90d134412c97a9e5a3341a))
- harden 3d room position editor ([7810ee7](https://github.com/uplbtools/room-tba/commit/7810ee7dd7ecc0cc389e83ba0b260bd8b50df524))
- keep edit toolbar clear of side panel ([b3fb4a7](https://github.com/uplbtools/room-tba/commit/b3fb4a7550bab400d745c4e9280443ceb54c20da))
- keep map control panels exclusive ([2a25961](https://github.com/uplbtools/room-tba/commit/2a25961cc5d03d5a1edb037c9ab48fd1929f3dc3))
- keep status bar anchored under overlays ([1f22c7b](https://github.com/uplbtools/room-tba/commit/1f22c7ba25255620310b3136b788a2af935d3134))
- **map:** drop accidental jeepney WIP from event-dim hotfix. ([17fd200](https://github.com/uplbtools/room-tba/commit/17fd2002465ed1c3d0ae748733b7baf76ee9a0dc))
- **map:** remove orphan editor WIP that breaks a clean checkout. ([b707fa7](https://github.com/uplbtools/room-tba/commit/b707fa77859db622fa4dcd73c8be7acc278a4457))
- move the offline-ready toast clear of the bottom bar ([7413d77](https://github.com/uplbtools/room-tba/commit/7413d774fc11dc9192013f615312f52a4dadc36f)), closes [#pwa-toast](https://github.com/uplbtools/room-tba/issues/pwa-toast)
- pin Vercel build runtime ([b0c3e2e](https://github.com/uplbtools/room-tba/commit/b0c3e2ec58dee45025ccd93d4a8d8a53496788eb))
- pre-merge safety fixes for offline versions and map chrome. ([bafcbe5](https://github.com/uplbtools/room-tba/commit/bafcbe5c3713294f0ac33a716d2dbe41b21b1741))
- precache the app shell so the PWA works offline ([ee7503f](https://github.com/uplbtools/room-tba/commit/ee7503f6c3ece39bae9b769aad6ffac03f699db4))
- prevent version label overflow in the status bar ([#171](https://github.com/uplbtools/room-tba/issues/171)) ([c8fa4f0](https://github.com/uplbtools/room-tba/commit/c8fa4f0cc9dc2d801a6c72775602a5d77aa1ead6))
- remove duplicate osm attribution ([b8d03a5](https://github.com/uplbtools/room-tba/commit/b8d03a5fb9a0e96463685e41fdc9cb2fdbe01dd2))
- restore 3D map pitch and zoom to pre-refactor values ([fa9893c](https://github.com/uplbtools/room-tba/commit/fa9893c2b353ec09d6eaa95efd13dd8af5916b71)), closes [#148](https://github.com/uplbtools/room-tba/issues/148)
- restore flat map after terrain toggle ([6b8bfbb](https://github.com/uplbtools/room-tba/commit/6b8bfbbafe02b817ddf331abad7edfcccc6d82bf))
- **review:** make the mobile drawer handle more discoverable ([3714d05](https://github.com/uplbtools/room-tba/commit/3714d053dbac47f05dc4a1a0f04f2ed1f06ab812))
- **review:** tighten offline download size estimate ([9763f62](https://github.com/uplbtools/room-tba/commit/9763f621ebcd845453e1f91a59ae41a68c942e19))
- stabilize entity prerender routes ([8f3b191](https://github.com/uplbtools/room-tba/commit/8f3b1914c6c2d5ba2b219a19058c5c83edee4d9c))
- **ui:** align event copy-link buttons with sidepanel actions. ([f9d9638](https://github.com/uplbtools/room-tba/commit/f9d9638de348cc7d11fa30aa408de642db30f991))
- **ui:** anchor mobile detail sheet below search and map tools. ([74d7516](https://github.com/uplbtools/room-tba/commit/74d751676e229fd86b30bcf9b81e2d98ff5c0030))
- **ui:** dim unrelated pins on event focus and mobile edge chrome. ([f31e0ea](https://github.com/uplbtools/room-tba/commit/f31e0ea216809ba8e833fed14816da4df3d85026))
- **ui:** keep offline maps visible in the status bar. ([a473365](https://github.com/uplbtools/room-tba/commit/a4733651a5d50c162418a7e915db35b52d3db24e))
- **ui:** restore mobile entity detail sheet above status bar. ([08f3b72](https://github.com/uplbtools/room-tba/commit/08f3b7273131dc9f65ac20c045070e7d2b3087e8))
- **ui:** shrink mobile search header with inline campus events. ([2ce8b8e](https://github.com/uplbtools/room-tba/commit/2ce8b8eadb56e5e1080493c8fa85bff4c6a004fe))
- **ui:** unify search chrome radius and toggle alignment. ([f7f465b](https://github.com/uplbtools/room-tba/commit/f7f465b4e6b7a8fcb1a64d57af592cf9e9aaf527))
- update array naming ([f620f5b](https://github.com/uplbtools/room-tba/commit/f620f5bf004e6fb677eaf2efdfe9d484003c481f))
- update college sync ([0d0e888](https://github.com/uplbtools/room-tba/commit/0d0e8889b7a586aff581eacf094aa2cac5d6c35a))
- update context object and derivation ([6715a83](https://github.com/uplbtools/room-tba/commit/6715a83f44e79b89d03f123fce365934aea3fa7c))
- update sw.js destination ([4d881d8](https://github.com/uplbtools/room-tba/commit/4d881d82e517b36b95854a1ec5371a5cddd2e1f4))
- update type field and change variable naming ([e276547](https://github.com/uplbtools/room-tba/commit/e276547354db9c120526ed4848730d50061fa648))
- use supported Vercel node runtime ([5457503](https://github.com/uplbtools/room-tba/commit/5457503a492911f865352925453c3e11ea59830e))

### Features

- add API routes for data in DB ([777ece1](https://github.com/uplbtools/room-tba/commit/777ece129e5cf740d9c356eb0d29147b3ec6871d))
- add building copy links ([24f3ab2](https://github.com/uplbtools/room-tba/commit/24f3ab2ec16340b43924b427def541ab2430d0e9))
- add building type filter ([9eb2377](https://github.com/uplbtools/room-tba/commit/9eb2377b92ec272718833db86f2bbe7d47b86a9d))
- add building-type to buildings table ([c703d14](https://github.com/uplbtools/room-tba/commit/c703d146adf07b39937d4620d90c69de653f2861))
- add data fetching for on-demand data querying ([db54279](https://github.com/uplbtools/room-tba/commit/db542796d0b40b29219a7e0826ae2e8d2b405f64))
- add data fetching for on-demand data querying ([95c55cc](https://github.com/uplbtools/room-tba/commit/95c55ccd41fd406507034ae28afd0dd71c15fe7a))
- add dorms ([1f2a94a](https://github.com/uplbtools/room-tba/commit/1f2a94abe04ec643bda6bedfe11ec2138a1e48bd))
- add fields to check sync ([a8e7f32](https://github.com/uplbtools/room-tba/commit/a8e7f32fd04b9e7889e5276f463940d29b6622ef))
- add function for getting dorms ([f9865b0](https://github.com/uplbtools/room-tba/commit/f9865b011fba3334a725482a761edb3e78dca160))
- add functionality for room search and viewing ([2b7153a](https://github.com/uplbtools/room-tba/commit/2b7153a9499674f47d8356f549e3382878122507))
- add functionality to local data sync ([504c670](https://github.com/uplbtools/room-tba/commit/504c670bb3783d593e75c91d3bcdea3b437029ff))
- add helper for client and move pgliteDB file ([c9679a8](https://github.com/uplbtools/room-tba/commit/c9679a8ea175b13b3082d77fa461d16e089e7e3f))
- add indicator for syncing ([7c33f25](https://github.com/uplbtools/room-tba/commit/7c33f258431548da145ac34aa75affd8449228cd))
- add inline room side panel editor ([e509853](https://github.com/uplbtools/room-tba/commit/e5098537a2135f8266db4cdba1f5cef51aecfe8e))
- add Makiling terrain mode ([4903e9c](https://github.com/uplbtools/room-tba/commit/4903e9cd61b0694779e094ddef8770d233f5f25f))
- add map orientation controls (2D toggle, rotate, tilt, reset north) ([afd302f](https://github.com/uplbtools/room-tba/commit/afd302f5c3fbdd3844bfcea0ce9e1287312c2f68)), closes [#173](https://github.com/uplbtools/room-tba/issues/173) [#174](https://github.com/uplbtools/room-tba/issues/174)
- add map orientation controls (2D toggle, rotate, tilt, reset north) ([9154abd](https://github.com/uplbtools/room-tba/commit/9154abdfef4a04360b1f56b15e3290b4be8257ab)), closes [#173](https://github.com/uplbtools/room-tba/issues/173) [#174](https://github.com/uplbtools/room-tba/issues/174)
- add native event support ([30b6d4f](https://github.com/uplbtools/room-tba/commit/30b6d4ff48c92d731b5945b6ada7dd32fa1f0f16))
- add new API endpoints ([578ece2](https://github.com/uplbtools/room-tba/commit/578ece2e9291d193a892bdaa63c72c53946d76b1))
- add new mechanism for data syncing ([6e74f0f](https://github.com/uplbtools/room-tba/commit/6e74f0f9007757f0a399094c3ecd2ea93bfdeb70))
- add pgLite for local data storage ([6669db7](https://github.com/uplbtools/room-tba/commit/6669db7d84837dcb94fad9fef6866ccb47a29774))
- add predicate function logic ([f2908c3](https://github.com/uplbtools/room-tba/commit/f2908c3cb9f30f2e2e6220bff93a554c54f18279))
- add responsive styling to sync toast ([a6f636a](https://github.com/uplbtools/room-tba/commit/a6f636acef38ef6a818c8c9148e321d32a98279e))
- add RoomPosition type ([120c025](https://github.com/uplbtools/room-tba/commit/120c025e257ee6f2b8df798dde42cf30a3442720))
- add services for backend ([9f626e3](https://github.com/uplbtools/room-tba/commit/9f626e30fcca75695484652a89d4d43d23637091))
- add syncBuilding function ([9a90e69](https://github.com/uplbtools/room-tba/commit/9a90e69f8a1c05775429a6606a39a41f8534dc1a))
- add terrain hillshade shadows ([752f3a5](https://github.com/uplbtools/room-tba/commit/752f3a593e841ad21077c04556a87dfa6622e416))
- add updateTable schema ([7df2d81](https://github.com/uplbtools/room-tba/commit/7df2d81cd91ca7a55c06727d0a38934f12724415))
- add utility fn and update type ([d8fb99e](https://github.com/uplbtools/room-tba/commit/d8fb99ee3f5907c691d9125f80210fa48dc75226))
- add utility function for checking the environment ([3d0a4ce](https://github.com/uplbtools/room-tba/commit/3d0a4ceba29613c73a6a65c3e19dcb1c4f2a8a28))
- add utils for syncing data ([a75927c](https://github.com/uplbtools/room-tba/commit/a75927ce9feb20ca9755ba7e291d6247b870748b))
- add versioned map editor updates ([429f14c](https://github.com/uplbtools/room-tba/commit/429f14c107dfe51075bda273941974458ff7db0b))
- add versioned room admin updates ([b5c6f72](https://github.com/uplbtools/room-tba/commit/b5c6f72e659526918d4cba2de3da511b8b260b30))
- add visual map editor with draggable pins ([c348321](https://github.com/uplbtools/room-tba/commit/c348321eaa636aa2a82e181005f1eb1c45d16154))
- add whacky loading spinner ([7bb74a6](https://github.com/uplbtools/room-tba/commit/7bb74a67c57644842e1d8cc766d9d3bd91e1365b))
- change sitemap generator ([b91dcf2](https://github.com/uplbtools/room-tba/commit/b91dcf223f036c8c9f244dd536529f7ab972d21b))
- create new Store to use for toast ([7519e52](https://github.com/uplbtools/room-tba/commit/7519e52771ed77f492e0ca53e71556ed2e14758c))
- **map:** 3D building viewer with OSM footprint and mock room placements ([ebb0eb0](https://github.com/uplbtools/room-tba/commit/ebb0eb0888baf7991329371be88768f7321f5b08))
- **map:** add draggable building indicators for admins ([e8c4c46](https://github.com/uplbtools/room-tba/commit/e8c4c468ecf9c8d77a3ea5a2dbc54184a0de2672))
- offline campus map download with progress and data size ([dbf8ef9](https://github.com/uplbtools/room-tba/commit/dbf8ef9e9af906f55fdeba3bf3c7c018675ae28f))
- scaffold editor GUI for non-technical room/building management ([839c27e](https://github.com/uplbtools/room-tba/commit/839c27e39274e545f9054b29d0694559d42c714d))
- sidebar retraction as a full-height sliding drawer ([#181](https://github.com/uplbtools/room-tba/issues/181)) ([c235d0d](https://github.com/uplbtools/room-tba/commit/c235d0d04da5b32510163a02b7268263b7d2b3ae))
- update api route for rooms ([167ed83](https://github.com/uplbtools/room-tba/commit/167ed83e322560938690a593330e47076bec8d18))
- update connection database connection and adapter ([d8fe6c6](https://github.com/uplbtools/room-tba/commit/d8fe6c65537788afc72d982422dac89d3745a658))
- update db schema ([7fb806a](https://github.com/uplbtools/room-tba/commit/7fb806a4b931bbc6cde3690fc1bc5bae9c91841d))
- update drizzle config to cloud db ([06a5e82](https://github.com/uplbtools/room-tba/commit/06a5e82000581be43e921b203704531d5b79ee65))
- update finalized classes in Room TBA ([dcd08a8](https://github.com/uplbtools/room-tba/commit/dcd08a892ec9c597ec46b1e3cd74657fced20126))
- update imports and update client directive ([f6d9c98](https://github.com/uplbtools/room-tba/commit/f6d9c98eec09f918f8f4bfc9a4d55b17e2f4c1d2))
- update jeepney routes ([110394a](https://github.com/uplbtools/room-tba/commit/110394aaaa38b51e6536e57cd858dd3d321cab66))
- update map styling ([00a3a0e](https://github.com/uplbtools/room-tba/commit/00a3a0eb96e3f3c44182e64c6020838f0a5e9fed))
- update map styling ([7e81c39](https://github.com/uplbtools/room-tba/commit/7e81c39a567d6bca1d0f7d94e313ed8b4b50fd16))
- update type field ([c7e6526](https://github.com/uplbtools/room-tba/commit/c7e65267da6789d7c8775e0ac9f0d7cddbd6e5ec))

## [1.7.3](https://github.com/smmariquit/room-tba/compare/v1.7.2...v1.7.3) (2026-06-11)

### Bug Fixes

- remove invalid comment headers from JSON files ([68cbe95](https://github.com/smmariquit/room-tba/commit/68cbe95e847900a21c5426cdb58caa4845b290e1))

## [1.7.2](https://github.com/smmariquit/room-tba/compare/v1.7.1...v1.7.2) (2026-06-11)

### Bug Fixes

- acknowledge where 3D building models come from ([811ae15](https://github.com/smmariquit/room-tba/commit/811ae158e73f4b8e13b1d484b8aaa3409b810d96))
- add largest campus to landing modal description ([1040b6d](https://github.com/smmariquit/room-tba/commit/1040b6d594d0313988c46bca3a2a20dddba2db29))

## [1.7.1](https://github.com/smmariquit/room-tba/compare/v1.7.0...v1.7.1) (2026-06-10)

### Bug Fixes

- update date of update ([cd46811](https://github.com/smmariquit/room-tba/commit/cd46811739dcf43fdc799829e96d467a6475806e))

# [1.7.0](https://github.com/smmariquit/room-tba/compare/v1.6.0...v1.7.0) (2026-06-10)

### Bug Fixes

- acknowledge where 3D building models come from ([811bd89](https://github.com/smmariquit/room-tba/commit/811bd8959cfcb70d2b9c124b7f9c76bc0ddd4555))
- change visibility of suggestions to avoid cluttering half of the map ([d754926](https://github.com/smmariquit/room-tba/commit/d7549266b5dba5cdf3c88813818638f628ba89de))
- **dorms:** polish UI, add socials/maps, filter, remove 5 dorms ([821954c](https://github.com/smmariquit/room-tba/commit/821954c5db05cf087c375d5d498068a1dc6f0dac))
- remove waypoints when the map is not pointing to building ([808b25d](https://github.com/smmariquit/room-tba/commit/808b25d5a24b509958187c9247225141a2176bb0))
- revised logo ([4068c9c](https://github.com/smmariquit/room-tba/commit/4068c9ce69cd3d7483ccb9298d93321a25e1b730))
- **seo:** prevent static pages from being cached to prevent large PWA load ([9829b9d](https://github.com/smmariquit/room-tba/commit/9829b9dd1ea67b79c3e9af395eb62815fd74e1c4))

### Features

- add jeepney route menu with mock Kaliwa/Kanan and Forestry routes ([caa6ed3](https://github.com/smmariquit/room-tba/commit/caa6ed3e823b8d17d923807ea6b832cef0f26705))
- add messenger contact link to status bar ([fa923f3](https://github.com/smmariquit/room-tba/commit/fa923f357dad8f0bfeeeccfd7963b763e50cd972))
- add messenger redirect ([b14b822](https://github.com/smmariquit/room-tba/commit/b14b8226488d6319bb83b148463e04561532704c))
- add new classes and seeding file ([8f5d2ae](https://github.com/smmariquit/room-tba/commit/8f5d2ae67d6c1efcd95753965595590069e96314))
- add x button to give users the option to remove the options ([f8db089](https://github.com/smmariquit/room-tba/commit/f8db08920ad5db102c61a884cfec44400aa60a1f))
- **dorms:** add UPLB dormitory feature with UP-managed and private dorms ([b74b247](https://github.com/smmariquit/room-tba/commit/b74b247c591be7190bf6d634bab91d8ac839044d))
- **map:** highlight dataset buildings yellow on 3D OSM map ([74d3a07](https://github.com/smmariquit/room-tba/commit/74d3a07a860e4a06cd05c025e8ac848b5ca54f55))
- **seo:** add crawlable entity pages ([89de2f1](https://github.com/smmariquit/room-tba/commit/89de2f110d203fc5c74650ee4105c8daaaad18f1))
- update status bar ([2f99c0a](https://github.com/smmariquit/room-tba/commit/2f99c0a9de88bc6349e8f3ceb13bf7d5fa91bd9a))

# [1.6.0](https://github.com/smmariquit/room-tba/compare/v1.5.0...v1.6.0) (2026-05-08)

### Bug Fixes

- change visibility of suggestions to avoid cluttering half of the map ([3103d51](https://github.com/smmariquit/room-tba/commit/3103d5123dd8dcc962f8e47314d05a0c66af9328))
- remove waypoints when the map is not pointing to building ([d3a462d](https://github.com/smmariquit/room-tba/commit/d3a462dca74c521feffa78b14ea29bbd6b38ec5a))

### Features

- add jeepney route menu with mock Kaliwa/Kanan and Forestry routes ([98fb7e8](https://github.com/smmariquit/room-tba/commit/98fb7e8ad0b9cd2dda7c16a4e761c596ae8d390a))
- add x button to give users the option to remove the options ([2ace62b](https://github.com/smmariquit/room-tba/commit/2ace62b67db3d2a733e7b8877b7678bd6866f250))

# [1.5.0](https://github.com/smmariquit/room-tba/compare/v1.4.0...v1.5.0) (2026-05-08)

### Features

- **map:** highlight dataset buildings yellow on 3D OSM map ([6b573c0](https://github.com/smmariquit/room-tba/commit/6b573c0282f12978b42f9269c366de4cfaa94fff))

# [1.4.0](https://github.com/smmariquit/room-tba/compare/v1.3.1...v1.4.0) (2026-05-01)

### Features

- add messenger contact link to status bar ([2a6d822](https://github.com/smmariquit/room-tba/commit/2a6d822f0d9b23073f3cc9b8ddc34d29700fcd7b))
- add messenger redirect ([bda4177](https://github.com/smmariquit/room-tba/commit/bda417718264db438cec65c9b590536a572ba05c))

## [1.3.1](https://github.com/smmariquit/room-tba/compare/v1.3.0...v1.3.1) (2026-04-23)

### Bug Fixes

- add padding to map when navigating ([0eb16b2](https://github.com/smmariquit/room-tba/commit/0eb16b2f2c79036f128f49c3e7f125b54b72c911))

# [1.3.0](https://github.com/smmariquit/room-tba/compare/v1.2.2...v1.3.0) (2026-04-22)

### Bug Fixes

- change minZoom and update map style ([e51bbda](https://github.com/smmariquit/room-tba/commit/e51bbdae6d44e6491c2ba1480c9a6d0ad371b36b))
- update map bounds ([f02e7db](https://github.com/smmariquit/room-tba/commit/f02e7dbbe7651ce1bc44e2e64790dccdd94ad426))

### Features

- Add veterinary hospital building ([9f0426a](https://github.com/smmariquit/room-tba/commit/9f0426adacfa71eb268d235853e5df591bc7512b))
- update flyout ([708e944](https://github.com/smmariquit/room-tba/commit/708e944121dec1120fd92b2e8a005066f01929ab))

## [1.2.2](https://github.com/smmariquit/room-tba/compare/v1.2.1...v1.2.2) (2026-04-22)

### Bug Fixes

- remove shrink property from icon to prevent a smaller arrow ([1c0c3f5](https://github.com/smmariquit/room-tba/commit/1c0c3f564910153ac2b90d477a3fb06576d74968))
- update progress bar styling for compatibility ([a21fbb5](https://github.com/smmariquit/room-tba/commit/a21fbb521f78c3eb89edca9685462a1e90827127))

## [1.2.1](https://github.com/smmariquit/room-tba/compare/v1.2.0...v1.2.1) (2026-04-18)

### Bug Fixes

- resolve missing images on landing page ([b935329](https://github.com/smmariquit/room-tba/commit/b93532994827d0f2c26809c8a86387205d142096))

# [1.2.0](https://github.com/smmariquit/room-tba/compare/v1.1.0...v1.2.0) (2026-04-18)

### Bug Fixes

- update changelog ([4f54450](https://github.com/smmariquit/room-tba/commit/4f544506bccb81b4442372a166d312f08e75333f))
- update suggestion for trending searches ([b1eeaa1](https://github.com/smmariquit/room-tba/commit/b1eeaa1dbb382a5f93045030384a94031afb1564))

### Features

- add changelog.md to /changelog route ([5bbb4e2](https://github.com/smmariquit/room-tba/commit/5bbb4e2afcd3a47af625af5ad753507cb1ae58c8))
- add close button to the modal when schedule is open ([8221c2b](https://github.com/smmariquit/room-tba/commit/8221c2b77a04bb2b149eb4649af2faffa17b117c))
- add more suggestions to trending searches ([5cb42d3](https://github.com/smmariquit/room-tba/commit/5cb42d30fa3500fa55daad52b7ccd18b2629007c))
- add reactive icons if the location is centered ([407a16f](https://github.com/smmariquit/room-tba/commit/407a16fea19edee596c33d406c325682fa9d8864))
- update icons with lucide-icons ([5d841b0](https://github.com/smmariquit/room-tba/commit/5d841b02af4a9e489d165a874ef9ecda5519d928))
- update icons with lucide-icons ([3a9ed78](https://github.com/smmariquit/room-tba/commit/3a9ed78917fb89a3f8bc3eb9425f6be0dd862e67))

# [1.1.0](https://github.com/smmariquit/room-tba/compare/v1.0.1...v1.1.0) (2026-04-15)

### Features

- add vercel analytics ([20aab87](https://github.com/smmariquit/room-tba/commit/20aab87545aa0afe5d622e2fff68b648d45f3b9b))

## [1.0.1](https://github.com/smmariquit/room-tba/compare/v1.0.0...v1.0.1) (2026-04-14)

### Bug Fixes

- reloadPrompt unable to show reload button ([5d7ee5d](https://github.com/smmariquit/room-tba/commit/5d7ee5da195ed1e0daf97826f2522b1a7fd82c22))

# 1.0.0 (2026-04-14)

### Bug Fixes

- add scrolling for classQuery component ([a5e5823](https://github.com/smmariquit/room-tba/commit/a5e58233f23e943465647fda83d63c72254402f5))
- added css styling to no directions on room modal ([afcd5cc](https://github.com/smmariquit/room-tba/commit/afcd5cc4ccba3c39033c0722823d2405ced684d2))
- change logic for visibility of suggestions when searching ([ab58f4a](https://github.com/smmariquit/room-tba/commit/ab58f4ade867801e5ecb7eef28822dc2b2a9407d))
- fix image path for contributors/devs based on public/ structure ([c2e04f8](https://github.com/smmariquit/room-tba/commit/c2e04f859d530577072e87a5255ec6544068fcb2))
- fix removed settype ([b90da9d](https://github.com/smmariquit/room-tba/commit/b90da9df05d49630e31a957ec6b26af3ae9bf5fa))
- move filter below search and add padding at mobile to hero-header ([e3ac095](https://github.com/smmariquit/room-tba/commit/e3ac095ddc58cb7f9b224c18e49bfc043cc4241c))
- replace transparency on hover to outline on hover on filter button on entry ([c8dfaef](https://github.com/smmariquit/room-tba/commit/c8dfaef00d4061bb8d3c330335af4f46a13210b2))
- reset filter and close modals on new search query ([32fa6ee](https://github.com/smmariquit/room-tba/commit/32fa6eee68b7f6d1fb253faafb417c3fed2cc01e))
- update font-family ([5ca632e](https://github.com/smmariquit/room-tba/commit/5ca632e0aea920b11d9767d729cc41728d511699))
- update results not showing in suggestion event ([fcef254](https://github.com/smmariquit/room-tba/commit/fcef254c853ca6f3810f479abb3c55b34355b07f))
- updateQuery refactor to change behavior for searching ([1e6085c](https://github.com/smmariquit/room-tba/commit/1e6085c987c81a2d6deea98f4e067ae7f347676b))

### Features

- add 3d map and markers per building ([88f4a5f](https://github.com/smmariquit/room-tba/commit/88f4a5fe293885e86ad39ecee5f63dd48ab162f2))
- add changelog route ([d3190ba](https://github.com/smmariquit/room-tba/commit/d3190ba3a20e7f70729a66f6c1ae25b78c095ada))
- add CollegeResult and DivisionResult components ([f1e52ac](https://github.com/smmariquit/room-tba/commit/f1e52ac759e2b2aea3441a99c5501ffcddfc65bf))
- add conditional render to prompt users to open google form to contribute to room-tba if there is no direction data for a room/building ([291c352](https://github.com/smmariquit/room-tba/commit/291c3521708ff3138bc955e489c6e5b86ed40861))
- add directions/routing to buildings via maplibregldirections api ([2a62bf7](https://github.com/smmariquit/room-tba/commit/2a62bf745cb59faf7a1b84dae38059ac0b9a6c18))
- add functionalities to map: ([7c3eace](https://github.com/smmariquit/room-tba/commit/7c3eace030d0652d16f351ef2a8ed0d0e47efa25))
- add icons to suggestions ([e61af54](https://github.com/smmariquit/room-tba/commit/e61af54c7b65c62924ee1520cd7ac115718a5d01))
- add map rotation on room/building ([5a39a09](https://github.com/smmariquit/room-tba/commit/5a39a098f3599f0dec6818cbdcc26022054a956f))
- add maroon colors to hero ([48907f2](https://github.com/smmariquit/room-tba/commit/48907f2a8f9eac4ef8271e96c842c262bacf8165))
- add maxBounds to restrict number of tiles ([cfc8467](https://github.com/smmariquit/room-tba/commit/cfc84675a333b397ca1423f4f538f48077beec0a))
- add sorting based on number of classes in that room in descending order ([f1dd827](https://github.com/smmariquit/room-tba/commit/f1dd8275d1c8e178e07b6924a93f7e9faf1e8d36))
- add zoom in when room is selected and add function to determine if active marker ([98ee497](https://github.com/smmariquit/room-tba/commit/98ee4976d4b423a457142609ccec2f4cbee5e7f9))
- add zoom out when query is cleared ([f48e395](https://github.com/smmariquit/room-tba/commit/f48e3954b45c90832bde5a55bfe82727f9c4ad1b))
- calibrated all building data ([4d34090](https://github.com/smmariquit/room-tba/commit/4d34090838ca28e94356736f63118edc15646ef8))
- **ci:** add semantic-release and wire UI version to package.json ([6ae9912](https://github.com/smmariquit/room-tba/commit/6ae9912c86c584fdad393102075e65bc794ef294))
- copy over code to classquery to visually align with other sidepanel components ([2aa1b92](https://github.com/smmariquit/room-tba/commit/2aa1b92ae4724222d4d1fc26356df4f3529ef473))
- edit RoomDisplay para onclick set query to that room ([0011955](https://github.com/smmariquit/room-tba/commit/001195593d4dd0c08725e4c54c9b4e96e257252c))
- edit the header section to be more like a hero section ([d423ebb](https://github.com/smmariquit/room-tba/commit/d423ebbc43917e79ce46abdc780aa55ed02c7e4f))
- esc button closes sidepanel and clears query + directions ([45f764d](https://github.com/smmariquit/room-tba/commit/45f764dbfdabc6e134659400eaaefc8cc79a1a82))
- improve adding history logic to queryHistory ([f9de00b](https://github.com/smmariquit/room-tba/commit/f9de00b0f1ab799af0a6d4a4a478727c8b0fea7c))
- initial release ([df8cb2f](https://github.com/smmariquit/room-tba/commit/df8cb2fbe8464391dbc9dc70f60027633be2909f))
- make the label visible when a certain zoom level is met ([b9d8bae](https://github.com/smmariquit/room-tba/commit/b9d8bae283effb35818076bf3041523cfc3478b8))
- migrate RoomModalContent to RoomResult component ([d0dacad](https://github.com/smmariquit/room-tba/commit/d0dacadf9147467b09a335bd97c768d408527dfb))
- readded room directions ([6de7230](https://github.com/smmariquit/room-tba/commit/6de7230ae2395888fd4395c3e5a11cf01f4155f4))
- reopen landingmodal on contributors in statusbar ([f981fdb](https://github.com/smmariquit/room-tba/commit/f981fdb71c5848148649ce92019aff2cc73053b8))
- **statusbar:** make status bar collapsible on mobile ([337c950](https://github.com/smmariquit/room-tba/commit/337c95092a0b43ca79c0abcc82356919e2a9fce2))
- update pitch when centering location ([21fb023](https://github.com/smmariquit/room-tba/commit/21fb023467a2cf8c74889c319060a58ed7afe56f))
- update Suggestion component visibility ([d685515](https://github.com/smmariquit/room-tba/commit/d6855155b48c1e1b2157fe281f856b3d23fce8f4))

### Performance Improvements

- limit routing to one request only on initial get directions ([5da0d90](https://github.com/smmariquit/room-tba/commit/5da0d90643f0472a9d6e412f0b820cf3dba7190c))
- removed infinite loop by untracking flyto in map ([c527b3f](https://github.com/smmariquit/room-tba/commit/c527b3fa16346842393f5ce4f12f72cd1dc07a82))
