// swift-tools-version: 5.9
import PackageDescription

// الاسم DarbNative لازم يفضل كده: Capacitor CLI بيسمّي الحزمة من اسم الـnpm (darb-native) وهو بيكتب CapApp-SPM/Package.swift.
// المسار لـcapacitor-ios نسبي للفولدر ده، وهو على نفس العمق من app/ سواء اتقرا من plugins/darb-native أو من node_modules/darb-native.
let package = Package(
    name: "DarbNative",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "DarbNative",
            targets: ["DarbNativePlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "DarbNativePlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/DarbNativePlugin")
    ]
)
