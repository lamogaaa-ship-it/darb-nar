// swift-tools-version: 5.9
import PackageDescription

// الاسم DarbSpace لازم يفضل كده: Capacitor CLI بيسمّي الحزمة من اسم الـnpm (darb-space) وهو بيكتب CapApp-SPM/Package.swift.
// المسار لـcapacitor-ios نسبي للفولدر ده، وهو على نفس العمق من app/ سواء اتقرا من plugins/darb-space أو من node_modules/darb-space.
// ARKit جزء من iOS نفسه: مفيش مكتبة زيادة.
let package = Package(
    name: "DarbSpace",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "DarbSpace",
            targets: ["DarbSpacePlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "DarbSpacePlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/DarbSpacePlugin")
    ]
)
