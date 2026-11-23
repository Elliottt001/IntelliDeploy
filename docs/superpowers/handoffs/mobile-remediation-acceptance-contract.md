# Mobile Remediation Acceptance Contract

Version: `mobile-remediation-v1-candidate`. Status: REVIEW_REQUIRED, not approved for runtime acceptance or release.

This new contract does not replace the old source/product contracts, approved images, pixel thresholds or historical results. All referenced bytes and the 2 PASS / 24 FAIL strict report are frozen below. Missing or changed historical inputs fail the reference check, not a relaxed comparison. The 71 existing approved snapshot images retain their exact scopes; they do not become native evidence.

Native Android/iOS evidence is required independently for all 26 frames at 320/360/375/390/430, actual Android dp, large text, long content and auxiliary routes. All 98 full tuples and 17 concrete routes remain required. Web/fixtures/simulation do not substitute for native function/visual/motion/performance/stability.

Preserve the 60Hz FPS >=55, p95 <=33.4ms and max <100ms lower line. The actual-refresh deadline is 1000/Hz (120Hz: 8.333333333333334ms). New deadline/late-frame/input gates, first-play timing tolerance, interrupt/reverse semantics and per-component material differences need explicit design/business approval tied to this contract hash. Every proposed threshold remains unapproved. Approval requires reviewer identity, scope, timestamp, evidence reference and matching contractHash; execution authorization is not approval.

Each round 1/2/3 requires >=10s actual activity, idle separate; presentation traces and clock alignment must be validated by T0.4. Stability requires a continuous20min window, five background/foreground cycles and one separately recorded restart. Render/GPU/JS attribution and real-device delivery are not inferred from these rules. Local tools may check preservation and rejection while approvals remain pending; runtime consumption is blocked.

Machine-readable frozen contract (contractHash is SHA-256 of JSON.stringify of this object without contractHash; array and key order are preserved). This is a candidate, not a self-signing evidence manifest. Append a reviewed new version for future policy changes; never overwrite historical references or assert approval in this task.

```json
{
  "version": "mobile-remediation-v1-candidate",
  "requiredFrames": [
    "119:76618",
    "270:26263",
    "188:16287",
    "188:16759",
    "266:21147",
    "268:22904",
    "268:23238",
    "268:23572",
    "268:23906",
    "270:26597",
    "825:6804",
    "845:3479",
    "846:3544",
    "849:3608",
    "849:3705",
    "849:3794",
    "849:3883",
    "849:3972",
    "852:4061",
    "852:4150",
    "852:4242",
    "852:4391",
    "168:6299",
    "380:147",
    "168:6358",
    "825:6452"
  ],
  "requiredRoutes": [
    "/",
    "/login",
    "/register",
    "/password-recovery",
    "/privacy",
    "/settings",
    "/store",
    "/store/ranking",
    "/community",
    "/community/:id",
    "/chatbot",
    "/app-detail/:id",
    "/app-gallery",
    "/library/favorites",
    "/library/recent",
    "/notifications",
    "/billing"
  ],
  "requiredMotions": [
    "[\"188:16337\",\"180:14868\",\"ON_CLICK\",\"NAVIGATE\",\"164:6118\"]",
    "[\"188:16805\",\"180:14868\",\"ON_CLICK\",\"NAVIGATE\",\"164:6118\"]",
    "[\"188:16806\",\"188:16753\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"266:21193\",\"180:14868\",\"ON_CLICK\",\"NAVIGATE\",\"164:6118\"]",
    "[\"266:21194\",\"188:16753\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"266:21221\",\"188:17009\",\"ON_PRESS\",\"NAVIGATE\",\"188:16759\"]",
    "[\"266:21248\",\"268:24331\",\"ON_HOVER\",\"NAVIGATE\",\"268:22904\"]",
    "[\"266:21339\",\"268:24332\",\"ON_HOVER\",\"NAVIGATE\",\"268:23238\"]",
    "[\"266:21373\",\"268:24333\",\"ON_HOVER\",\"NAVIGATE\",\"268:23572\"]",
    "[\"266:21480\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"266:21480/248:20524\",\"268:24335\",\"ON_CLICK\",\"NAVIGATE\",\"168:6258\"]",
    "[\"266:21493\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"266:21500\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"266:21507\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:22898\",\"268:24334\",\"ON_HOVER\",\"NAVIGATE\",\"268:23906\"]",
    "[\"268:22950\",\"180:14868\",\"ON_CLICK\",\"NAVIGATE\",\"164:6118\"]",
    "[\"268:22951\",\"188:16753\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"268:22978\",\"188:17009\",\"ON_PRESS\",\"NAVIGATE\",\"188:16759\"]",
    "[\"268:23006\",\"268:24337\",\"ON_CLICK\",\"NAVIGATE\",\"168:6258\"]",
    "[\"268:23013\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23099\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23147\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23189\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23284\",\"180:14868\",\"ON_CLICK\",\"NAVIGATE\",\"164:6118\"]",
    "[\"268:23285\",\"188:16753\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"268:23312\",\"188:17009\",\"ON_PRESS\",\"NAVIGATE\",\"188:16759\"]",
    "[\"268:23347\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23426\",\"268:24337\",\"ON_CLICK\",\"NAVIGATE\",\"168:6299\"]",
    "[\"268:23427\",\"825:5826\",\"ON_CLICK\",\"NAVIGATE\",\"168:6299\"]",
    "[\"268:23433\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23481\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23523\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23618\",\"180:14868\",\"ON_CLICK\",\"NAVIGATE\",\"164:6118\"]",
    "[\"268:23619\",\"188:16753\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"268:23646\",\"188:17009\",\"ON_PRESS\",\"NAVIGATE\",\"188:16759\"]",
    "[\"268:23681\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23767\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23789\",\"825:6803\",\"ON_CLICK\",\"NAVIGATE\",\"168:6358\"]",
    "[\"268:23815\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23857\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:23952\",\"180:14868\",\"ON_CLICK\",\"NAVIGATE\",\"164:6118\"]",
    "[\"268:23953\",\"188:16753\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"268:23980\",\"188:17009\",\"ON_PRESS\",\"NAVIGATE\",\"188:16759\"]",
    "[\"268:24015\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:24101\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:24149\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"268:24191\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"270:26353\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"270:26439\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"270:26487\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"270:26529\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"270:26760\",\"228:19806\",\"ON_CLICK\",\"SWAP_STATE\",\"228:19793\"]",
    "[\"280:26959\",\"382:202\",\"ON_CLICK\",\"SCROLL_TO\",null]",
    "[\"280:26962\",\"386:137\",\"ON_CLICK\",\"NAVIGATE\",\"380:147\"]",
    "[\"380:190\",\"382:201\",\"ON_CLICK\",\"SCROLL_TO\",null]",
    "[\"380:196\",\"386:138\",\"ON_CLICK\",\"NAVIGATE\",\"168:6299\"]",
    "[\"825:5828\",\"825:5844\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"825:5849\",\"825:5867\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"825:5869\",\"825:5885\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"825:5887\",\"825:6693\",\"DRAG\",\"NAVIGATE\",\"825:6452\"]",
    "[\"825:6080\",\"825:6099\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"825:6100\",\"825:6119\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"825:6133\",\"825:6152\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"825:6153\",\"825:6170\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"825:6434\",\"825:6451\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"825:6488\",\"825:6694\",\"DRAG\",\"NAVIGATE\",\"168:6358\"]",
    "[\"825:6491\",\"825:6099\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"825:6532\",\"825:6119\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"825:6588\",\"825:6170\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"825:6606\",\"825:6152\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"825:6640\",\"825:6451\",\"ON_HOVER\",\"NAVIGATE\",\"188:16287\"]",
    "[\"825:6672\",\"825:5885\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"825:6884\",\"228:19806\",\"ON_CLICK\",\"SWAP_STATE\",\"228:19793\"]",
    "[\"825:6984\",\"825:6784\",\"ON_CLICK\",\"NAVIGATE\",\"270:25363\"]",
    "[\"845:3503\",\"392:4025\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"845:3539\",\"852:4336\",\"ON_CLICK\",\"NAVIGATE\",\"846:3544\"]",
    "[\"846:3544\",\"852:4337\",\"AFTER_TIMEOUT\",\"NAVIGATE\",\"849:3608\"]",
    "[\"846:3568\",\"392:4025\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"849:3608\",\"852:4338\",\"AFTER_TIMEOUT\",\"NAVIGATE\",\"849:3705\"]",
    "[\"849:3632\",\"392:4025\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"849:3705\",\"852:4339\",\"AFTER_TIMEOUT\",\"NAVIGATE\",\"849:3794\"]",
    "[\"849:3729\",\"392:4025\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"849:3794\",\"852:4340\",\"AFTER_TIMEOUT\",\"NAVIGATE\",\"849:3883\"]",
    "[\"849:3818\",\"392:4025\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"849:3883\",\"852:4341\",\"AFTER_TIMEOUT\",\"NAVIGATE\",\"849:3972\"]",
    "[\"849:3907\",\"392:4025\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"849:3972\",\"852:4342\",\"AFTER_TIMEOUT\",\"NAVIGATE\",\"852:4061\"]",
    "[\"849:3996\",\"392:4025\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"852:4061\",\"852:4343\",\"AFTER_TIMEOUT\",\"NAVIGATE\",\"852:4150\"]",
    "[\"852:4085\",\"392:4025\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"852:4150\",\"852:4364\",\"AFTER_TIMEOUT\",\"NAVIGATE\",\"852:4391\"]",
    "[\"852:4174\",\"392:4025\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"852:4415\",\"392:4025\",\"ON_CLICK\",\"NAVIGATE\",\"266:21147\"]",
    "[\"248:20538\",\"248:20540\",\"ON_HOVER\",\"SWAP_STATE\",\"248:20537\"]",
    "[\"228:19794\",\"228:19806\",\"ON_CLICK\",\"SWAP_STATE\",\"228:19793\"]",
    "[\"228:19793\",\"228:19805\",\"AFTER_TIMEOUT\",\"SWAP_STATE\",\"228:19791\"]",
    "[\"228:19791\",\"228:19807\",\"ON_CLICK\",\"SWAP_STATE\",\"228:19792\"]",
    "[\"228:19792\",\"228:19808\",\"AFTER_TIMEOUT\",\"SWAP_STATE\",\"228:19794\"]"
  ],
  "widths": [
    320,
    360,
    375,
    390,
    430
  ],
  "platforms": [
    "android",
    "ios"
  ],
  "additionalCoverage": [
    "android-real-dp",
    "large-font",
    "long-content",
    "loading",
    "empty",
    "error",
    "keyboard",
    "back",
    "accessibility"
  ],
  "references": [
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-46.png",
      "hash": "f4cb9d3dd20934d09b0466506bd6f3067e56f8ff9200c5e54751cbabed9f16e5"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-47.png",
      "hash": "27be22cd4395b154e68ca6eea967818aeb96d3ab133d6dc386b1a11360624d46"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-48.png",
      "hash": "95cede446baed9fae9d4d486cc3b8ca7799ec48170464d6aaf76ccdfa8a347f1"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-49.png",
      "hash": "1115ebb1f3f9bbfbc0a8ea9d8fa69aea46993f7f6bbbd5ae1fa3d81ddb6a2c4d"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-50.png",
      "hash": "ccbc83af636ae8188344a8c3c86214ab5447a25764d9e79ee86c9175ba0e2f49"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-51.png",
      "hash": "d49bac29941dd2502c5852905bc1265cfd7a0beac9cbafc1c9832bb07a726d3b"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-52.png",
      "hash": "4655feafe1470a3c4bc843ceaac81f6aa2b3548d0991a27362f9e8b81b6988da"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-53.png",
      "hash": "67ab6598e9811618c9c26c183172f10923e6edcd05a05c371ad8f8b3910a5e67"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-54.png",
      "hash": "e06444dd50c6a9a2a81158d631db78840d0517e611d3fe373f7868f3eb051360"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-55.png",
      "hash": "e4324b96dfe3d08d2a2beee2b8111391887226f1b8058d3166996c9d1ecbdf64"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/chatbot-page-58.png",
      "hash": "d919bb534e684d6746527ac7a72689a6d274b40ceffaa1ed36923747c5c8b513"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/community-page-59.png",
      "hash": "1d55921a36efb791417e4d3933f454905d2820f64bbe8b876857f77028dd131a"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/community-page-60.png",
      "hash": "5fe293383409abfd5395fbac48aca1e11e35ce5e46ce4e9dbe9ce11a148b410e"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/home-page-02.png",
      "hash": "6676faf816ed09d49487a77c913b8a4bd7b1b1ed9efd5d14b91d114d01bcb5e7"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/home-page-29.png",
      "hash": "93cfd01804726f485e16e5f808a88126be37a813d46fe3648b14ff0e15a98890"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/home-page-30.png",
      "hash": "deda0128fcd71573960220f1cc389753a3147d6e5feccbf0aafc4d94a37c8c73"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/home-page-31.png",
      "hash": "6676faf816ed09d49487a77c913b8a4bd7b1b1ed9efd5d14b91d114d01bcb5e7"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/home-page-32.png",
      "hash": "6b2139c08a5fb0d768d8baa68f9c12698dd12474c7b5c32813e1aee3efa1ee7f"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/home-page-33.png",
      "hash": "a2e8f4c4a896296c50287a592a524b9dfd903306198bda6d0c7a62decc289601"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/home-page-34.png",
      "hash": "b2ff6d8725f06acf64d930e100f39d622e4a5003eaab74508b2d1cef695a1fc5"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/home-page-35.png",
      "hash": "960ba11961a87a1c1babda5b687f4bc3679be715a020587b41874b8dd5667fb7"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/login-page-01.png",
      "hash": "3b53d84e247f2fc83766c4a23dcfceca7f3fcdf50463201b5b4f25328e0cfc94"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/products-page-56.png",
      "hash": "439289016d7c053d01743004a5901eed62cf7f46abbb3a47d1e59e40354d91c6"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/products-page-57.png",
      "hash": "ab9036e43809bc07e40e39fec754e5c1526b7a6005d535811eea80fb8c8b8893"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/store-page-03.png",
      "hash": "c55b8414629e43bb5361d293ce66219329195fef02f6d912c37b7fb6876b27a5"
    },
    {
      "path": "frontend/artifacts/figma/mobile/actual/store-page-40.png",
      "hash": "02fbd93d430d734c7b946b7b14ad1ac317820fdbf2c10bd415ef783ec43ee4c0"
    },
    {
      "path": "frontend/artifacts/figma/mobile/collection.json",
      "hash": "4702a6ab7770cc14ee02e379d6dea52f68ac404a6fb22494f5610c5bfb22404f"
    },
    {
      "path": "frontend/artifacts/figma/mobile/product-approval.json",
      "hash": "60803a8f1deed7b17acf77592b1ae8a6f2f89c7670a12a645c615314bbe31fee"
    },
    {
      "path": "frontend/artifacts/figma/mobile/product-candidate.json",
      "hash": "2d721ecdaedc0e30bcd458d61380ba41c4b9571ec9a86cb7a2e8bda50c377921"
    },
    {
      "path": "frontend/artifacts/figma/mobile/product-report.json",
      "hash": "8d713f532f2f2463d232bf617df1555aa4c443248b59862121a0ceb684d8e748"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-01.png",
      "hash": "3ee95c38bec15724fe54840511e281dfd9798d0104fd93bba919dd1426d2eb86"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-02.png",
      "hash": "561324abd795ebb1797451a2d25cf3a3879b85b435a7bb3babf7649a0a925374"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-03.png",
      "hash": "8e17efa46fb4191c66fd2ddea6a673b63f8012bdfa7b233aefdb51602c3549ff"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-29.png",
      "hash": "025adda3232a636927ce4882070de8a4defe40231063886240f8af91570f4620"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-30.png",
      "hash": "f560b7e33019fccb27aea43016b08f737f376d9fd22b1ae194fad1ec60299ef5"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-31.png",
      "hash": "66e29a1c284c601d7ec8b0ac00c349ad98f16a44d3c299ba4ee40e853cae7a39"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-32.png",
      "hash": "35993abe2d29a83d41b11bcecbdb26d86d75f641b123b656ab7f455e9712a64e"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-33.png",
      "hash": "3f4aa58baf39d279bfbe333cbdc699dac6836e2a47d53fc17a2f52259b7a9013"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-34.png",
      "hash": "f16110dab4ad04d92e336b549ab0ebb36e75e84daf79884de308a21b24a79c1d"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-35.png",
      "hash": "7d0d14cd67f799b145a469349b4f73c7d1da64c7b50da8a1f3478942b8c49260"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-40.png",
      "hash": "2073c9045e367a6131dfe2cb39d3f387133426fed69f9a4b1fecf8dc1c65f654"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-46.png",
      "hash": "6b8f19c67e5ca9c302c638c80dc4c09b1a33b1f6286361378b879c52e7f8426d"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-47.png",
      "hash": "e162d825d146003421a588373534a93f9e1086d131a25437062eef1a1a0f72ca"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-48.png",
      "hash": "71a701c887733464969e97fb894cc7b21bd0244108397291059e88b2f15ac93b"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-49.png",
      "hash": "d43a047bfad6d263226cc8a492c19b5c73c2550713371d36d9c48190a01d59c8"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-50.png",
      "hash": "a6816f93e7ff0f1396dd976e2ec64b95fe594c7b24964e792612db58f2e554cd"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-51.png",
      "hash": "b8bb7f0903b8435a4f5ac6a37268d9c67a0df4c3739aec0154f99e04988602c4"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-52.png",
      "hash": "84105dddda996383d169490d0754c6d680166e834c237d05fb26f2e0a1a3f948"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-53.png",
      "hash": "da5c1f9a64c528c274fb6a56cb5180635bb9997dc2aee786adf5a15f9132e017"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-54.png",
      "hash": "4ca1c4ebe350c4b8fcc2ed22d97d6ffb14b64faedd410a9b16a9d7024c038d39"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-55.png",
      "hash": "1d2ff9d98c9573d747902be59cc0ebb182b8383657b731033a523b3f058add01"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-56.png",
      "hash": "2b2ccb94cf0ec8f6d19b4fe950135f48a360c75155d063f1b30f990adaa3218d"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-57.png",
      "hash": "ddb4c2f5600e049623c0d875671245c028a85130e9586b22a74723149a30b438"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-58.png",
      "hash": "6ceac2da049c5c5007d8be918c3b5e91d7f24bf8fa9b2629fc8c2831a5f6901c"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-59.png",
      "hash": "008c913786f5bee1281b11a82957113d7a84889e3684129d401e666f01391767"
    },
    {
      "path": "frontend/artifacts/figma/mobile/reference/page-60.png",
      "hash": "79ddb583f683922ed306c113f6bbe00f1ffaddc5dcfbdea4dea04f5d25552638"
    },
    {
      "path": "frontend/artifacts/figma/mobile/supplemental-amendment-approval.json",
      "hash": "ef3443b7f6bf229a9599ca3d7ff36390b666ac313f6746a77f7682afafe39770"
    },
    {
      "path": "frontend/artifacts/figma/mobile/supplemental-approval.json",
      "hash": "8c14bc0bd5c5a6a275d7ec58dc36b4d126cbf34e952f7c7cc140d27cde1607d4"
    },
    {
      "path": "frontend/artifacts/figma/mobile/visual-report.json",
      "hash": "dd381ea404d1c7af4c8ce865ff92deedd3b53d777e27d23d4879bbb60db9cc0d"
    },
    {
      "path": "frontend/artifacts/native-render-performance/comparison.json",
      "hash": "d96a83086069297f0f3200bdb5409aa03f645037237bad21eb424ce705772e16"
    },
    {
      "path": "frontend/design/mobileEvidence.ts",
      "hash": "29262c41cad7692fee92de0562c3f7aacf010080d38e9e425772c2c59054455f"
    },
    {
      "path": "frontend/design/sourceMotionEvidence.ts",
      "hash": "bbf0028c032eb5302264955b68e7145524cfc946023274e6145c7049a50a96e4"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-app-detail-app-320.png",
      "hash": "769b27f84f777fa23cd5494ded60e0680c2e8f145ca659f77046b7d3b4ebee87"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-app-detail-app-360.png",
      "hash": "c3c87b64e1c61bc1e7aeb5522d1b5b70dbadb53394d559c26c4fe407daa77fba"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-app-detail-app-375.png",
      "hash": "7564b8e2d86a39ffda090e1e6449c74ae8f9ba4694916edfd110b4f694fce87f"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-app-detail-app-390.png",
      "hash": "16dd2e5efcc3217bffc5c928f11e17ad71b40a6d6b423156ac9ab5e74e891678"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-app-detail-app-430.png",
      "hash": "9bb3360f61537396f4d37400f75b18c12a5f74fd2186de05bc3dc5ee9d717dd5"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-billing-320.png",
      "hash": "d4c3cec2b33431dfd255065efe2df2d2e276350955d5dd258b0bcbcc664ded73"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-billing-360.png",
      "hash": "781e43174bf90e85b4deb38327dc01efd8b3912910cf52c2fa8bc91a65a8e1b1"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-billing-375.png",
      "hash": "e30e7e819dc6367a5f24d45cba5a3379322eac5ee3b4d37292375c602ba23133"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-billing-390.png",
      "hash": "90402af5a0585961e6bfb68784fbb41203ee879e641882ed4bb16b0b9fc2c023"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-billing-430.png",
      "hash": "f5316ada3333f55aba362e4f497855c42c72517c8dba7f20fcfa176f43ffad68"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-community-notes-320.png",
      "hash": "72953ed4b3ab45b81c6e3efe958e2d201745095bd3458e85e7d2c043a0ebe826"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-community-notes-360.png",
      "hash": "63b931d82a26002ca4720ad78b7734d47d8e21bff91d735c35c1c616afda22a0"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-community-notes-375.png",
      "hash": "69315aa4b7b3a62b6807bfa13a7bc8f3065154ecd6e7f0dc03ca2368a24bb65c"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-community-notes-390.png",
      "hash": "7439a2521bed6e7e80191ba8cf656e6d74723bc8c3f38ad261fd20fa4cf6b006"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-community-notes-430.png",
      "hash": "480f8e9df30296d3de3a19899cabced7ec96cf830c72fe3c05b1691a07cddd69"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-library-favorites-320.png",
      "hash": "1b22a62928b212e0ac21c7b3377e26372969efbab81d65aff5a2f0f1b8acea8f"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-library-favorites-360.png",
      "hash": "cc9b971609ad8619d785481bdfc4d3fdf48b0f195b44ce30580d6dd73ac7a5aa"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-library-favorites-375.png",
      "hash": "a6849f0201fa8db9b9bcb1bcf2480b5c2a67a0371192250ab8be00e3c077733a"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-library-favorites-390.png",
      "hash": "4061b4e551c18d7c14f6f4551272f531218309ea98f1b302000ebf40c902ea4c"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-library-favorites-430.png",
      "hash": "f52424bc7cb428d71ed94123c6d5d9c2d37f4b12296e0015a47b8762c1e043be"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-library-recent-320.png",
      "hash": "33b26a696931917c32d003727588eb8b77611bdb026bed19501abb20e082a34a"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-library-recent-360.png",
      "hash": "dbd47ff7f6c28b7d667926e25b11bbf4ec7e441a0f780f67a17ae151b7ee73f7"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-library-recent-375.png",
      "hash": "63794f36948b39db723b69a7062bc545f4a82b1f084f99d463383bc522586b66"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-library-recent-390.png",
      "hash": "36ba20c5d123f94b3b067009e5d3992aed6e2c610419006dc42035a8c8b69566"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-library-recent-430.png",
      "hash": "eaaf81063f260d6594db16abac714e7c26bd2576579c5c484345965b80ceaf2b"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-notifications-320.png",
      "hash": "9aa08f55dd9954d429f4b4f8ae190fd7ae4497361ba4b0ab2285c4d4fc2bfa6e"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-notifications-360.png",
      "hash": "6808d839701774f87741396d1d18ff160a2e96025424ebba38f4056077d3cbe1"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-notifications-375.png",
      "hash": "a40e43c0b07d715e805be36103e7f3e368dbb48d8a47b18fc19b036600182311"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-notifications-390.png",
      "hash": "8b8224043236bc506f5e1de7f096b9fce944d5054a0b6c489f65ee90b54e783a"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-notifications-430.png",
      "hash": "37d5a1f82269fabbd0085c26ae63518cec67c979b2ebe8c702776d2f5085b5b1"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-password-recovery-320.png",
      "hash": "14e9d25b5b3799fa3270e95c3e7e15a3875ef5019a1b49c76a1fc0a3bf84d207"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-password-recovery-360.png",
      "hash": "a5376b319936976825ececfc44f7f178d03c3dbc6864ee719808f8c62d25c699"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-password-recovery-375.png",
      "hash": "410a9c34742c9cf3a6f77bd9d994e6409ff8965c74abfa599040854fec239f02"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-password-recovery-390.png",
      "hash": "9313d3586b156a3974975651803916b8c8bb852a94e127dfd05e0935b951ba6d"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-password-recovery-430.png",
      "hash": "060cacd4c7f0529eb10b6dd70a6b682839a27c3d9e886509207be02735161dc2"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-privacy-320.png",
      "hash": "f26902b890260f575e5289540960c98efccd71e33d1c8077d3a57d774ee45c5d"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-privacy-360.png",
      "hash": "e857acb2d54ada79b838984ce8c5fa107211aa1a3ab04dbfbd598005ccae7acc"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-privacy-375.png",
      "hash": "9de9166004f8d3c6872e7fe3ae03ecec9ae4648e069b1cb177dc657bb852d01c"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-privacy-390.png",
      "hash": "c8c002d9bf055ba0caec48a0cf0f5c56979fef767dd6bffef862961778c690a4"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-privacy-430.png",
      "hash": "9ce674af25ec015367925df936bea4270a482edba00dfefbc93f610e5339e889"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-settings-320.png",
      "hash": "6742431ba00e2252b7b62461b25b5597caf3799aa348ffabef4d70401e8a67d1"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-settings-360.png",
      "hash": "1e4e25042b0ee66cba922bc206b81ecb372fa73b8d52b2492deef2911928a6cf"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-settings-375.png",
      "hash": "4bef3030452cc29706123f80de00186a7a16b3d84300e29a6bf49709aeee1075"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-settings-390.png",
      "hash": "20900afe3ffa4e9927af055f2fefbef7c7993857307de90f2a5130d1c1c24c06"
    },
    {
      "path": "frontend/e2e/mobile-support-responsive.spec.ts-snapshots/supplemental-settings-430.png",
      "hash": "4a318893b059ddd57aca73f0db3b106b96ad430aa9c4d4c082214c07e2aeafb4"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-46-darwin.png",
      "hash": "f4cb9d3dd20934d09b0466506bd6f3067e56f8ff9200c5e54751cbabed9f16e5"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-47-darwin.png",
      "hash": "27be22cd4395b154e68ca6eea967818aeb96d3ab133d6dc386b1a11360624d46"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-48-darwin.png",
      "hash": "95cede446baed9fae9d4d486cc3b8ca7799ec48170464d6aaf76ccdfa8a347f1"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-49-darwin.png",
      "hash": "1115ebb1f3f9bbfbc0a8ea9d8fa69aea46993f7f6bbbd5ae1fa3d81ddb6a2c4d"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-50-darwin.png",
      "hash": "ccbc83af636ae8188344a8c3c86214ab5447a25764d9e79ee86c9175ba0e2f49"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-51-darwin.png",
      "hash": "d49bac29941dd2502c5852905bc1265cfd7a0beac9cbafc1c9832bb07a726d3b"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-52-darwin.png",
      "hash": "4655feafe1470a3c4bc843ceaac81f6aa2b3548d0991a27362f9e8b81b6988da"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-53-darwin.png",
      "hash": "67ab6598e9811618c9c26c183172f10923e6edcd05a05c371ad8f8b3910a5e67"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-54-darwin.png",
      "hash": "e06444dd50c6a9a2a81158d631db78840d0517e611d3fe373f7868f3eb051360"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-55-darwin.png",
      "hash": "e4324b96dfe3d08d2a2beee2b8111391887226f1b8058d3166996c9d1ecbdf64"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-chatbot-page-58-darwin.png",
      "hash": "d919bb534e684d6746527ac7a72689a6d274b40ceffaa1ed36923747c5c8b513"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-community-page-59-darwin.png",
      "hash": "218fb03ad9722eaf331f04bbcd3a582516ae0b0e4f2005d34ccd9cdc2c190d09"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-community-page-60-darwin.png",
      "hash": "f3cd2fc2f88ba08a841a45c27ac41bcb27ed409069c6756ba8f5e3bd6229bd79"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-home-page-02-darwin.png",
      "hash": "893235467059082a5c27af8e1218019d83eafaa6c87ec40c18afa6c0a49ac9b2"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-home-page-29-darwin.png",
      "hash": "9516eedfca77ce1ff243ff5f462d500002b5f1a9ac0c8335016e870d5bf38224"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-home-page-30-darwin.png",
      "hash": "f5e95e7ea524ec9a6254dd76bbb8f1d0b502cba1b0a684adb5a37e0a54e39367"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-home-page-31-darwin.png",
      "hash": "893235467059082a5c27af8e1218019d83eafaa6c87ec40c18afa6c0a49ac9b2"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-home-page-32-darwin.png",
      "hash": "ac40954852ac72dd259fc9da54c1c71bfd78f48bb32512ca60ce2cee5e3f1cb1"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-home-page-33-darwin.png",
      "hash": "b50eb37e9d88686e4938117768200b49f218339b89e49c3e1e5ba847a5456137"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-home-page-34-darwin.png",
      "hash": "c64971b5a1d59ee9f54cba05cc7a37e58c8a2279fa3b0a7a3ad8c543276bc5a8"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-home-page-35-darwin.png",
      "hash": "943cee66cecc49259a9fcb46c5b50efdbbad92fff9bddec3d6a95e34b23570c2"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-login-page-01-darwin.png",
      "hash": "3b53d84e247f2fc83766c4a23dcfceca7f3fcdf50463201b5b4f25328e0cfc94"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-products-page-56-darwin.png",
      "hash": "439289016d7c053d01743004a5901eed62cf7f46abbb3a47d1e59e40354d91c6"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-products-page-57-darwin.png",
      "hash": "ab9036e43809bc07e40e39fec754e5c1526b7a6005d535811eea80fb8c8b8893"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-store-page-03-darwin.png",
      "hash": "c55b8414629e43bb5361d293ce66219329195fef02f6d912c37b7fb6876b27a5"
    },
    {
      "path": "frontend/e2e/mobile-visual.spec.ts-snapshots/product-store-page-40-darwin.png",
      "hash": "02fbd93d430d734c7b946b7b14ad1ac317820fdbf2c10bd415ef783ec43ee4c0"
    },
    {
      "path": "frontend/scripts/mobile-visual-contract.cjs",
      "hash": "94dea61c30ff17ca9543f398a2041bd5b1366fd1ac1beb7210be8a7c38f2d24a"
    }
  ],
  "history": {
    "formal": [
      {
        "actual": "login-page-01.png",
        "reference": "page-01.png",
        "actualSha256": "3b53d84e247f2fc83766c4a23dcfceca7f3fcdf50463201b5b4f25328e0cfc94",
        "referenceSha256": "3ee95c38bec15724fe54840511e281dfd9798d0104fd93bba919dd1426d2eb86",
        "meanAbsoluteError": 0.037474504693822894,
        "changedPixelRatio": 0.09101165581569151,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "home-page-02.png",
        "reference": "page-02.png",
        "actualSha256": "893235467059082a5c27af8e1218019d83eafaa6c87ec40c18afa6c0a49ac9b2",
        "referenceSha256": "561324abd795ebb1797451a2d25cf3a3879b85b435a7bb3babf7649a0a925374",
        "meanAbsoluteError": 0.021014393100164414,
        "changedPixelRatio": 0.04300148033170928,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "store-page-03.png",
        "reference": "page-03.png",
        "actualSha256": "c55b8414629e43bb5361d293ce66219329195fef02f6d912c37b7fb6876b27a5",
        "referenceSha256": "8e17efa46fb4191c66fd2ddea6a673b63f8012bdfa7b233aefdb51602c3549ff",
        "meanAbsoluteError": 0.04854393186585202,
        "changedPixelRatio": 0.1370276951379008,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "home-page-29.png",
        "reference": "page-29.png",
        "actualSha256": "9516eedfca77ce1ff243ff5f462d500002b5f1a9ac0c8335016e870d5bf38224",
        "referenceSha256": "025adda3232a636927ce4882070de8a4defe40231063886240f8af91570f4620",
        "meanAbsoluteError": 0.020807203961603998,
        "changedPixelRatio": 0.04324580692450308,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "home-page-30.png",
        "reference": "page-30.png",
        "actualSha256": "f5e95e7ea524ec9a6254dd76bbb8f1d0b502cba1b0a684adb5a37e0a54e39367",
        "referenceSha256": "f560b7e33019fccb27aea43016b08f737f376d9fd22b1ae194fad1ec60299ef5",
        "meanAbsoluteError": 0.021139111445897724,
        "changedPixelRatio": 0.04338593541154659,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "home-page-31.png",
        "reference": "page-31.png",
        "actualSha256": "893235467059082a5c27af8e1218019d83eafaa6c87ec40c18afa6c0a49ac9b2",
        "referenceSha256": "66e29a1c284c601d7ec8b0ac00c349ad98f16a44d3c299ba4ee40e853cae7a39",
        "meanAbsoluteError": 0.021014656119949047,
        "changedPixelRatio": 0.04300148033170928,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "home-page-32.png",
        "reference": "page-32.png",
        "actualSha256": "ac40954852ac72dd259fc9da54c1c71bfd78f48bb32512ca60ce2cee5e3f1cb1",
        "referenceSha256": "35993abe2d29a83d41b11bcecbdb26d86d75f641b123b656ab7f455e9712a64e",
        "meanAbsoluteError": 0.023771000133670412,
        "changedPixelRatio": 0.05181520286293278,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "home-page-33.png",
        "reference": "page-33.png",
        "actualSha256": "b50eb37e9d88686e4938117768200b49f218339b89e49c3e1e5ba847a5456137",
        "referenceSha256": "3f4aa58baf39d279bfbe333cbdc699dac6836e2a47d53fc17a2f52259b7a9013",
        "meanAbsoluteError": 0.0223631867364383,
        "changedPixelRatio": 0.05746345880222481,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "home-page-34.png",
        "reference": "page-34.png",
        "actualSha256": "c64971b5a1d59ee9f54cba05cc7a37e58c8a2279fa3b0a7a3ad8c543276bc5a8",
        "referenceSha256": "f16110dab4ad04d92e336b549ab0ebb36e75e84daf79884de308a21b24a79c1d",
        "meanAbsoluteError": 0.025577598492220296,
        "changedPixelRatio": 0.05080915218672301,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "home-page-35.png",
        "reference": "page-35.png",
        "actualSha256": "943cee66cecc49259a9fcb46c5b50efdbbad92fff9bddec3d6a95e34b23570c2",
        "referenceSha256": "7d0d14cd67f799b145a469349b4f73c7d1da64c7b50da8a1f3478942b8c49260",
        "meanAbsoluteError": 0.028545363444965506,
        "changedPixelRatio": 0.09099728366317424,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "store-page-40.png",
        "reference": "page-40.png",
        "actualSha256": "02fbd93d430d734c7b946b7b14ad1ac317820fdbf2c10bd415ef783ec43ee4c0",
        "referenceSha256": "2073c9045e367a6131dfe2cb39d3f387133426fed69f9a4b1fecf8dc1c65f654",
        "meanAbsoluteError": 0.04666390871635354,
        "changedPixelRatio": 0.12845470616134178,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "chatbot-page-46.png",
        "reference": "page-46.png",
        "actualSha256": "f4cb9d3dd20934d09b0466506bd6f3067e56f8ff9200c5e54751cbabed9f16e5",
        "referenceSha256": "6b8f19c67e5ca9c302c638c80dc4c09b1a33b1f6286361378b879c52e7f8426d",
        "meanAbsoluteError": 0.015358641097010432,
        "changedPixelRatio": 0.02819097716264965,
        "comparedPixels": 278316,
        "status": "PASS"
      },
      {
        "actual": "chatbot-page-47.png",
        "reference": "page-47.png",
        "actualSha256": "27be22cd4395b154e68ca6eea967818aeb96d3ab133d6dc386b1a11360624d46",
        "referenceSha256": "e162d825d146003421a588373534a93f9e1086d131a25437062eef1a1a0f72ca",
        "meanAbsoluteError": 0.029421867483681266,
        "changedPixelRatio": 0.06341352994437977,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "chatbot-page-48.png",
        "reference": "page-48.png",
        "actualSha256": "95cede446baed9fae9d4d486cc3b8ca7799ec48170464d6aaf76ccdfa8a347f1",
        "referenceSha256": "71a701c887733464969e97fb894cc7b21bd0244108397291059e88b2f15ac93b",
        "meanAbsoluteError": 0.025306702204396996,
        "changedPixelRatio": 0.04792034953074922,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "chatbot-page-49.png",
        "reference": "page-49.png",
        "actualSha256": "1115ebb1f3f9bbfbc0a8ea9d8fa69aea46993f7f6bbbd5ae1fa3d81ddb6a2c4d",
        "referenceSha256": "d43a047bfad6d263226cc8a492c19b5c73c2550713371d36d9c48190a01d59c8",
        "meanAbsoluteError": 0.03641661563613167,
        "changedPixelRatio": 0.06379798502421707,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "chatbot-page-50.png",
        "reference": "page-50.png",
        "actualSha256": "ccbc83af636ae8188344a8c3c86214ab5447a25764d9e79ee86c9175ba0e2f49",
        "referenceSha256": "a6816f93e7ff0f1396dd976e2ec64b95fe594c7b24964e792612db58f2e554cd",
        "meanAbsoluteError": 0.03731940286618295,
        "changedPixelRatio": 0.06820304977076416,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "chatbot-page-51.png",
        "reference": "page-51.png",
        "actualSha256": "d49bac29941dd2502c5852905bc1265cfd7a0beac9cbafc1c9832bb07a726d3b",
        "referenceSha256": "b8bb7f0903b8435a4f5ac6a37268d9c67a0df4c3739aec0154f99e04988602c4",
        "meanAbsoluteError": 0.03565630998083995,
        "changedPixelRatio": 0.06671553198522542,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "chatbot-page-52.png",
        "reference": "page-52.png",
        "actualSha256": "4655feafe1470a3c4bc843ceaac81f6aa2b3548d0991a27362f9e8b81b6988da",
        "referenceSha256": "84105dddda996383d169490d0754c6d680166e834c237d05fb26f2e0a1a3f948",
        "meanAbsoluteError": 0.0393919705883762,
        "changedPixelRatio": 0.07278417338564797,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "chatbot-page-53.png",
        "reference": "page-53.png",
        "actualSha256": "67ab6598e9811618c9c26c183172f10923e6edcd05a05c371ad8f8b3910a5e67",
        "referenceSha256": "da5c1f9a64c528c274fb6a56cb5180635bb9997dc2aee786adf5a15f9132e017",
        "meanAbsoluteError": 0.042596937115820854,
        "changedPixelRatio": 0.07481783296684344,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "chatbot-page-54.png",
        "reference": "page-54.png",
        "actualSha256": "e06444dd50c6a9a2a81158d631db78840d0517e611d3fe373f7868f3eb051360",
        "referenceSha256": "4ca1c4ebe350c4b8fcc2ed22d97d6ffb14b64faedd410a9b16a9d7024c038d39",
        "meanAbsoluteError": 0.03463322877357538,
        "changedPixelRatio": 0.0671790339039078,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "chatbot-page-55.png",
        "reference": "page-55.png",
        "actualSha256": "e4324b96dfe3d08d2a2beee2b8111391887226f1b8058d3166996c9d1ecbdf64",
        "referenceSha256": "1d2ff9d98c9573d747902be59cc0ebb182b8383657b731033a523b3f058add01",
        "meanAbsoluteError": 0.025233864511181956,
        "changedPixelRatio": 0.06044568044956093,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "chatbot-page-58.png",
        "reference": "page-58.png",
        "actualSha256": "d919bb534e684d6746527ac7a72689a6d274b40ceffaa1ed36923747c5c8b513",
        "referenceSha256": "6ceac2da049c5c5007d8be918c3b5e91d7f24bf8fa9b2629fc8c2831a5f6901c",
        "meanAbsoluteError": 0.020711544605290438,
        "changedPixelRatio": 0.04472254559565386,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "products-page-56.png",
        "reference": "page-56.png",
        "actualSha256": "439289016d7c053d01743004a5901eed62cf7f46abbb3a47d1e59e40354d91c6",
        "referenceSha256": "2b2ccb94cf0ec8f6d19b4fe950135f48a360c75155d063f1b30f990adaa3218d",
        "meanAbsoluteError": 0.013108173367988068,
        "changedPixelRatio": 0.02088273760761149,
        "comparedPixels": 278316,
        "status": "PASS"
      },
      {
        "actual": "products-page-57.png",
        "reference": "page-57.png",
        "actualSha256": "ab9036e43809bc07e40e39fec754e5c1526b7a6005d535811eea80fb8c8b8893",
        "referenceSha256": "ddb4c2f5600e049623c0d875671245c028a85130e9586b22a74723149a30b438",
        "meanAbsoluteError": 0.04197025020790305,
        "changedPixelRatio": 0.1279696460138835,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "community-page-59.png",
        "reference": "page-59.png",
        "actualSha256": "218fb03ad9722eaf331f04bbcd3a582516ae0b0e4f2005d34ccd9cdc2c190d09",
        "referenceSha256": "008c913786f5bee1281b11a82957113d7a84889e3684129d401e666f01391767",
        "meanAbsoluteError": 0.041063776004085076,
        "changedPixelRatio": 0.08189252504347576,
        "comparedPixels": 278316,
        "status": "FAIL"
      },
      {
        "actual": "community-page-60.png",
        "reference": "page-60.png",
        "actualSha256": "f3cd2fc2f88ba08a841a45c27ac41bcb27ed409069c6756ba8f5e3bd6229bd79",
        "referenceSha256": "79ddb583f683922ed306c113f6bbe00f1ffaddc5dcfbdea4dea04f5d25552638",
        "meanAbsoluteError": 0.035290233408453664,
        "changedPixelRatio": 0.06630592563848288,
        "comparedPixels": 278316,
        "status": "FAIL"
      }
    ],
    "native": {
      "ios": {
        "status": "NOT_RUN",
        "prerequisite": "Matching rebuilt cn.elliotttzhang.intellideploy app and recorded automated native interaction are required; browser pixels do not verify native rendering"
      },
      "android": {
        "status": "NOT_RUN",
        "prerequisite": "Matching rebuilt cn.elliotttzhang.intellideploy app and recorded automated Android interaction are required; browser pixels do not verify native rendering"
      }
    },
    "source": "INCOMPLETE",
    "homeActivity": "NOT_RUN",
    "androidProductPerformance": "SIMULATION_ONLY_LOCAL_SCOPE",
    "iosPresentation": "NOT_RUN"
  },
  "legacyThresholds": {
    "meanAbsoluteError": 0.08,
    "changedPixelRatio": 0.03,
    "channelDelta": 32,
    "exactRGBA": true,
    "fps60Min": 55,
    "p95MsMax": 33.4,
    "maxMsExclusive": 100
  },
  "proposedThresholds": {
    "missedDeadlineRatioMax": 0.05,
    "consecutiveLateFramesMax": 3,
    "inputP95MsMax": 100,
    "inputMaxMsMax": 200,
    "motionDurationRelativeError": 0.05
  },
  "minimumActivityMs": 10000,
  "rounds": [
    1,
    2,
    3
  ],
  "motionProgress": [
    0,
    0.25,
    0.5,
    0.75,
    1
  ],
  "stability": {
    "continuousMs": 1200000,
    "backgroundCycles": 5,
    "independentRestart": 1
  },
  "approvals": {
    "performance": null,
    "input": null,
    "material": null,
    "motion": null
  },
  "release_ready": false,
  "contractHash": "d484325d145a5eb9a3184c37038f2dd2741e6738941d48e693e2588ff846a891"
}
```

## Pending Human Review Package - 2026-11-23

The offline reference/hash check passes for all134 frozen references. The machine-readable candidate above is unchanged, including its four null approval fields. Completing offline implementation is not approval of these policies. Review the following scopes separately against contractHash d484325d145a5eb9a3184c37038f2dd2741e6738941d48e693e2588ff846a891:

| Scope | Decision required | Current status |
| --- | --- | --- |
| performance | Actual-refresh deadline1000/Hz; missed-deadline ratio <=0.05; consecutive late frames <=3; preserve existing60Hz lower line | REVIEW_REQUIRED |
| input | Native touch/display clock alignment; p95 <=100ms and max <=200ms; complete per-device/per-round input and >=10s activity | REVIEW_REQUIRED |
| material | Per-component source/product visual differences, five widths/Android dp/large fonts; do not grant a blanket rendering exception | REVIEW_REQUIRED |
| motion | First-play duration relative error <=0.05, exact source curves,0/25/50/75/100% shape, interruption/reversal/touch/prototype semantics | REVIEW_REQUIRED |

Each eventual private approval record must supply status=APPROVED, this contractHash, exact scope, nonempty reviewer, real ISO timestamp at, and SHA-256 evidenceHash of the reviewed evidence. Do not prefill reviewer/time/evidence or put credentials here. A record makes prerequisites approved, not native verification PASS. Source/input/registry changes require matching scoped review; private complete-input approval additionally binds the exact flow, expanded registry row, source, task/scenario/device/platform/appId/round as documented in mobile-remediation-progress.md.

The user's164:6118 -> /chatbot approval is T1.3 route semantics only. The five billing Web fixture differences have a separate HUMAN_ACCEPTED_LOCAL_EXCEPTION; original pixel FAILs remain. Neither decision fills these four policy scopes or approves native geometry, material, playback, latency, stability or release. No stage exit/build/install/production operation is authorized by this package.
