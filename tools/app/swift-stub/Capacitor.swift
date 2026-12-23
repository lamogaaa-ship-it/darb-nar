// Capacitor متقلّد للمراجعة بس (tools/app/swift-check.mjs): نفس أسامي وتوقيعات Capacitor iOS 9 اللي الإضافات بتستخدمها،
// منقولة من app/node_modules/@capacitor/ios (CAPPlugin.h وCAPPluginCall.swift وJSTypes.swift وCAPPlugin+Bridge.swift وCAPBridgeProtocol.swift).
// مش بيتبني في التطبيق. لو إضافة استخدمت حاجة مش هنا، زوّدها من المصدر الحقيقي بنفس التوقيع.
import Foundation
import UIKit
import WebKit

public typealias PluginCallResultData = [String: Any]
public let CAPPluginReturnPromise = "promise"
public let CAPPluginReturnCallback = "callback"
public let CAPPluginReturnNone = "none"

@objc open class CAPPluginMethod: NSObject {
    @objc public init(name: String, returnType: String) {}
}

@objc public protocol CAPBridgedPlugin: NSObjectProtocol {
    var identifier: String { get }
    var jsName: String { get }
    var pluginMethods: [CAPPluginMethod] { get }
}

@objc open class CAPPluginCall: NSObject {
    @objc public var options: NSDictionary = [:]
    @objc public var keepAlive = false
    public func getString(_ key: String) -> String? { options[key] as? String }
    public func getString(_ key: String, _ defaultValue: String) -> String { getString(key) ?? defaultValue }
    public func getBool(_ key: String) -> Bool? { (options[key] as? NSNumber)?.boolValue }
    public func getBool(_ key: String, _ defaultValue: Bool) -> Bool { getBool(key) ?? defaultValue }
    public func getInt(_ key: String) -> Int? { (options[key] as? NSNumber)?.intValue }
    public func getFloat(_ key: String) -> Float? { (options[key] as? NSNumber)?.floatValue }
    public func getDouble(_ key: String) -> Double? { (options[key] as? NSNumber)?.doubleValue }
    @objc public func resolve() {}
    @objc public func resolve(_ data: PluginCallResultData = [:]) {}
    @objc public func reject(_ message: String, _ code: String? = nil, _ error: Error? = nil, _ data: PluginCallResultData? = nil) {}
    @objc public func unavailable(_ message: String) {}
}

@objc public protocol CAPBridgeProtocol: NSObjectProtocol {
    var viewController: UIViewController? { get }
    var webView: WKWebView? { get }
}

@objc open class CAPPlugin: NSObject {
    @objc public weak var webView: WKWebView?
    @objc public weak var bridgeRef: NSObject?
    @objc public var pluginId = ""
    @objc public var pluginName = ""
    public var bridge: CAPBridgeProtocol? { bridgeRef as? CAPBridgeProtocol }
    @objc open func load() {}
    @objc open func notifyListeners(_ eventName: String, data: [String: Any]?) {}
    @objc open func notifyListeners(_ eventName: String, data: [String: Any]?, retainUntilConsumed: Bool) {}
}
