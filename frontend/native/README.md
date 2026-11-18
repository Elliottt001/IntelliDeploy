# iOS screenshot compatibility

`IOSViewScreenshotService.mm` adapts the MIT-licensed screenshot implementation in `@shopify/react-native-skia@2.4.18`. The original license is in `LICENSE.Skia.md`.

The Expo config plugin redirects the generated Skia Pod source reference to this file; dependency files are not edited. UIKit rendering, image format, and Skia ownership stay unchanged. A failed legacy UIManager lookup falls back to the live scene's view tree; an unmounted or zero-size view returns an unavailable capture instead of an application-fatal exception.

When upgrading Skia, compare the upstream screenshot implementation and remove this adapter once upstream supports the current Fabric/scene runtime. Run the iOS linkage inspector and verify an actual cold launch after rebuilding Pods.
