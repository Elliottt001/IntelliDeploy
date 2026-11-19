import XCTest
import Foundation
import Vision

final class MobileAcceptanceTests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "cn.elliotttzhang.intellideploy")
    func element(_ id: String) -> XCUIElement { app.descendants(matching: .any).matching(identifier: id).firstMatch }
    func wait(_ id: String, timeout: TimeInterval = 30) {
        let target = id == "home-bottom-nav" ? "bottom-nav-store" : id
        let found = element(target).waitForExistence(timeout: timeout)
        if !found { screenshot("missing-" + id) }
        XCTAssertTrue(found, "Missing native element: " + id)
    }
    func tap(_ id: String) { wait(id); element(id).tap() }
    func replaceText(_ id: String, with value: String) {
        let field = element(id); field.tap()
        if let current = field.value as? String, current != field.placeholderValue, !current.isEmpty {
            if current != "在这里输入你的问题……" {
                field.press(forDuration:1)
                let selectors=["全选","选择全部","Select All"]
                var selected=false
                for label in selectors {
                    let action=app.descendants(matching:.any).matching(NSPredicate(format:"label == %@",label)).firstMatch
                    if action.exists && action.isHittable {action.tap();selected=true;break}
                }
                XCTAssertTrue(selected,"Use native Select All before replacing an existing value")
            }
        }
        field.typeText(value)
    }
    func secret(_ key: String) throws -> String {
        guard let value = ProcessInfo.processInfo.environment[key], !value.isEmpty else { throw NSError(domain: "Private test environment missing", code: 1) }
        return value
    }
    override func setUpWithError() throws {
        continueAfterFailure = false
        addUIInterruptionMonitor(withDescription:"Dismiss test credential save offer") { alert in
            for label in ["以后","Not Now","Later"] where alert.buttons[label].exists {alert.buttons[label].tap();return true}
            return false
        }
    }
    func open(_ path: String) {
        app.open(URL(string: "intellideploy://" + path)!)
        let system = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        for label in ["打开", "Open"] where system.buttons[label].exists { system.buttons[label].tap() }
    }
    func login(persistent: Bool = true, destination: String = "home-bottom-nav", accountKey: String = "MAESTRO_USERNAME", passwordKey: String = "MAESTRO_PASSWORD") throws {
        if !element("login-account").exists {
            open("settings")
            if app.buttons["退出登录"].waitForExistence(timeout: 10) { app.buttons["退出登录"].tap() }
            else if app.buttons["登录"].exists { app.buttons["登录"].tap() }
        }
        wait("login-account")
        let username = try secret(accountKey), password = try secret(passwordKey)
        replaceText("login-account", with: username)
        let complete=XCTNSPredicateExpectation(predicate:NSPredicate{_,_ in self.element("login-account").value as? String == username},object:element("login-account"))
        let entered=XCTWaiter.wait(for:[complete],timeout:5) == .completed
        if !entered {screenshot("account-input-incomplete");print("NATIVE_INPUT_LENGTH",(element("login-account").value as? String)?.count ?? -1,username.count)}
        XCTAssertTrue(entered,"Account input must complete")
        replaceText("login-password", with: password)
        element("login-password").typeText("\n")
        tap("login-privacy")
        if persistent { tap("login-remember") }
        XCTAssertTrue(element("login-submit").isEnabled, "Native consent and input validation must enable submit")
        tap("login-submit"); wait(destination); dismissPasswordOffer()
        if persistent && destination == "home-bottom-nav" {
            app.terminate(); app.launch(); open(""); wait(destination); dismissPasswordOffer()
        }
    }
    func screenshot(_ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot()); attachment.name = name; attachment.lifetime = .keepAlways; add(attachment)
    }
    func dismissPasswordOffer() {
        let system=XCUIApplication(bundleIdentifier:"com.apple.springboard")
        for owner in [app,system] {
            for label in ["以后","Not Now","Later"] {
                let button=owner.buttons[label]
                if button.exists && button.isHittable {button.tap();return}
            }
        }
        // Some iOS remote password sheets are absent from the app's AX tree.
        // Identify the live sheet and unique Later text with Apple Vision;
        // derive the tap from the current screenshot instead of fixed coordinates.
        let picture=app.screenshot()
        guard let cg=picture.image.cgImage else{return}
        let request=VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.recognitionLanguages=["zh-Hans","en-US"]
        guard (try? VNImageRequestHandler(cgImage:cg).perform([request])) != nil else{return}
        let texts=(request.results ?? []).compactMap{item -> (String,CGRect)? in
            guard let text=item.topCandidates(1).first?.string else{return nil};return (text,item.boundingBox)
        }
        guard texts.contains(where:{$0.0.contains("保存密码")||$0.0.contains("Save Password")}) else{return}
        let targets=texts.filter{["以后","Not Now","Later"].contains($0.0.trimmingCharacters(in:.whitespacesAndNewlines))}
        guard targets.count==1 else{return}
        let box=targets[0].1
        let attachment=XCTAttachment(screenshot:picture);attachment.name="verified-password-offer-later";attachment.lifetime = .keepAlways;add(attachment)
        app.coordinate(withNormalizedOffset:CGVector(dx:box.midX,dy:1-box.midY)).tap()
        print("NATIVE_PASSWORD_OFFER","verified-live-title-and-later-text")
    }
    func faultControl(_ action: String) throws {
        var request=URLRequest(url:URL(string:"http://127.0.0.1:9206/__closure/"+action)!)
        request.httpMethod="POST"
        let done=DispatchSemaphore(value:0)
        var responseCode=0
        URLSession.shared.dataTask(with:request){_,response,_ in responseCode=(response as? HTTPURLResponse)?.statusCode ?? 0;done.signal()}.resume()
        XCTAssertEqual(done.wait(timeout:.now()+10),.success)
        XCTAssertEqual(responseCode,204)
    }
    func readFaultState() throws -> [String:Any] {
        let done=DispatchSemaphore(value:0);var body:Data?
        URLSession.shared.dataTask(with:URL(string:"http://127.0.0.1:9206/__closure/state")!){data,_,_ in body=data;done.signal()}.resume()
        XCTAssertEqual(done.wait(timeout:.now()+5),.success)
        return try JSONSerialization.jsonObject(with:body ?? Data()) as? [String:Any] ?? [:]
    }
    func testRevokedSessionReturnsToOwnedTask() throws {
        app.terminate();app.launch();open("");try login()
        open("app-detail/"+(try secret("MAESTRO_APP_ID")));wait("job-status")
        try faultControl("revoke");wait("login-account")
        try login(destination:"job-status")
        XCTAssertTrue(app.staticTexts["任务已提交，等待处理"].exists)
        screenshot("revoked-session-owned-task-restored")
    }
    func testControlledHostedDeliveryCallbackAndReturn() throws {
        app.terminate();app.launch();open("");try login()
        open("app-detail/"+(try secret("MAESTRO_DELIVERY_APP_ID")));wait("job-status")
        tap("chatbot-settings");tap("delivery-management-toggle");tap("open-app")
        let browser=XCUIApplication(bundleIdentifier:"com.apple.mobilesafari")
        let back=browser.links["返回原生任务"].firstMatch
        XCTAssertTrue(back.waitForExistence(timeout:30),"Controlled real HTTP identity callback page must load")
        let picture=XCTAttachment(screenshot:XCUIScreen.main.screenshot());picture.name="controlled-hosted-callback";picture.lifetime = .keepAlways;add(picture)
        back.tap()
        let system=XCUIApplication(bundleIdentifier:"com.apple.springboard")
        for label in ["打开","Open"] where system.buttons[label].exists {system.buttons[label].tap()}
        wait("job-status");tap("chatbot-settings");tap("delivery-management-toggle")
        XCTAssertTrue(app.staticTexts["受控本地交付夹具：未执行模型生成或生产部署"].waitForExistence(timeout:30))
        screenshot("controlled-delivery-returned-to-same-task")
    }
    func testLatePreviousAccount401KeepsReplacementSession() throws {
        app.terminate();open("login");wait("login-account");try login()
        open("app-detail/"+(try secret("MAESTRO_APP_ID")));wait("job-status")
        open("chatbot");wait("create-prompt")
        replaceText("create-prompt",with:"account-a-private-draft")
        XCTAssertEqual(element("create-prompt").value as? String,"account-a-private-draft")
        open("notifications");wait("notification-"+(try secret("MAESTRO_JOB_ID")))
        try faultControl("arm")
        open("settings")
        XCTAssertTrue(app.staticTexts["正在读取账号…"].waitForExistence(timeout:10))
        // Use the ordinary public login route while A's real request stays pending.
        // No internal fixture or injected token is used for the account switch.
        open("login");wait("login-account");dismissPasswordOffer()
        let other=try secret("MAESTRO_OTHER_USERNAME")
        replaceText("login-account",with:other)
        replaceText("login-password",with:try secret("MAESTRO_OTHER_PASSWORD"))
        element("login-password").typeText("\n")
        tap("login-privacy");tap("login-remember")
        tap("login-submit")
        let deadline=Date().addingTimeInterval(8)
        while Date()<deadline {
            if (try readFaultState()["replacementStatus"] as? Int) == 200 {break}
            Thread.sleep(forTimeInterval:0.05)
        }
        XCTAssertEqual(try readFaultState()["replacementStatus"] as? Int,200,"Native replacement bearer must be used before old response release")
        try faultControl("release")
        wait("home-bottom-nav");dismissPasswordOffer()
        XCTAssertEqual(try readFaultState()["upstreamStatus"] as? Int,401,"Old native request must actually return 401")
        open("settings")
        XCTAssertTrue(app.staticTexts["当前账号："+other].waitForExistence(timeout:30))
        screenshot("replacement-session-survived-late-401")
        open("app-gallery");wait("product-folder-created");tap("products-actions-open");tap("products-app-list-toggle")
        XCTAssertTrue(app.staticTexts["这个文件夹还没有应用"].waitForExistence(timeout:30))
        open("chatbot");wait("create-prompt")
        let bDraft=element("create-prompt").value as? String ?? ""
        XCTAssertTrue(bDraft.isEmpty || bDraft=="在这里输入你的问题……", "B cannot inherit A draft")
        XCTAssertFalse(element("last-app").exists,"B cannot inherit A last app")
        open("notifications")
        XCTAssertTrue(app.staticTexts["暂无任务更新"].waitForExistence(timeout:30))
        XCTAssertFalse(element("notification-"+(try secret("MAESTRO_JOB_ID"))).exists)
        try login()
        open("chatbot");wait("create-prompt")
        XCTAssertEqual(element("create-prompt").value as? String,"account-a-private-draft")
    }
    func testAuthAndNavigation() throws {
        app.terminate(); app.launch()
        open("")
        try login()
        tap("bottom-nav-store"); wait("store-search"); tap("store-category-open"); wait("store-filter-panel"); tap("store-category-open")
        screenshot("store-native")
        tap("bottom-nav-community"); wait("community-control-search"); tap("community-control-search"); wait("community-search-input")
        element("community-search-input").tap(); element("community-search-input").typeText("controlled\n")
        app.buttons["搜索公开帖子"].tap(); tap("community-control-top"); screenshot("community-native")
        open("app-gallery"); wait("products-actions-open"); screenshot("products-native")
        open("settings"); XCTAssertTrue(app.buttons["退出登录"].waitForExistence(timeout: 30))
        app.buttons["隐私协议"].tap(); XCTAssertTrue(app.staticTexts["阅读与同意"].waitForExistence(timeout: 30)); screenshot("privacy-native")
        app.buttons["返回"].tap(); XCTAssertTrue(app.staticTexts["账号与设置"].waitForExistence(timeout: 30))
    }
    func testMemorySessionAndProtectedRecovery() throws {
        app.terminate(); app.launch(); try login(persistent: false)
        app.terminate(); app.launch(); open(""); wait("login-account")
        open("app-detail/" + (try secret("MAESTRO_APP_ID"))); wait("login-account")
        try login(persistent: true, destination: "job-status")
        XCTAssertTrue(app.staticTexts["任务已提交，等待处理"].exists); screenshot("protected-job-native")
        app.terminate(); app.launch(); open(""); wait("home-bottom-nav")
        open("chatbot"); wait("create-prompt")
        for _ in 0..<8 where !element("last-app").isHittable { app.scrollViews.firstMatch.swipeUp() }
        tap("last-app"); wait("job-status")
    }
    func testAccountIsolationAndMemoryRestart() throws {
        app.terminate(); app.launch(); open("")
        try login(accountKey: "MAESTRO_OTHER_USERNAME", passwordKey: "MAESTRO_OTHER_PASSWORD")
        open("app-gallery")
        wait("product-folder-created")
        let emptyFolder = element("product-folder-created")
        XCTAssertEqual(emptyFolder.label, "我创建的文件夹")
        tap("products-actions-open"); tap("products-app-list-toggle")
        XCTAssertTrue(app.staticTexts["这个文件夹还没有应用"].waitForExistence(timeout: 30)); screenshot("account-b-empty-library")
        open("app-detail/" + (try secret("MAESTRO_APP_ID"))); wait("workspace-error")
        XCTAssertFalse(element("job-status").exists); screenshot("account-b-isolated")
        try login(persistent: false, accountKey: "MAESTRO_OTHER_USERNAME", passwordKey: "MAESTRO_OTHER_PASSWORD")
        app.terminate(); app.launch(); open(""); wait("login-account")
        try login(); screenshot("account-a-restored")
    }
    func testInternalStorageSeed() throws {
        app.terminate(); app.launch(); open("storage-migration")
        tap("migration-account"); element("migration-account").typeText(try secret("MAESTRO_USERNAME"))
        tap("migration-password"); element("migration-password").typeText(try secret("MAESTRO_PASSWORD"))
        for key in ["return", "Return", "done", "Done", "完成"] where app.keyboards.buttons[key].exists { app.keyboards.buttons[key].tap(); break }
        tap("migration-seed")
        XCTAssertTrue(app.staticTexts["旧凭证已写入，安全存储为空"].waitForExistence(timeout: 30)); screenshot("legacy-storage-seeded")
    }
    func testProductStorageBootstrap() throws {
        app.terminate(); app.launch(); open(""); wait("home-bottom-nav")
        screenshot("legacy-token-product-bootstrap")
    }
    func testInternalStorageInspect() throws {
        app.terminate(); app.launch(); open("storage-migration"); tap("migration-inspect")
        XCTAssertTrue(app.staticTexts["已迁移：安全凭证存在，旧记录已清理"].waitForExistence(timeout: 30)); screenshot("legacy-storage-migrated")
    }
    func testTaskNotificationsLibrariesAndShareCancel() throws {
        app.terminate(); app.launch(); open("notifications")
        let notification = "notification-" + (try secret("MAESTRO_JOB_ID"))
        wait(notification)
        app.buttons["查看本轮原生验收"].tap(); wait("job-status")
        open("notifications"); wait(notification)
        let readMarker=app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@ AND label CONTAINS %@", "本轮原生验收", "已读")).firstMatch
        screenshot("native-notification-read")
        XCTAssertTrue(readMarker.waitForExistence(timeout: 30))
        for kind in ["favorites", "recent"] {
            open("library/" + kind); wait("product-folder-" + kind)
            tap("product-folder-" + kind)
            XCTAssertTrue(app.staticTexts["这个文件夹还没有应用"].waitForExistence(timeout: 30))
        }
        let share=app.buttons["分享广场公开入口"].firstMatch
        XCTAssertTrue(share.waitForExistence(timeout: 30)); share.tap()
        let copy=app.descendants(matching:.any).matching(NSPredicate(format:"label == %@ OR label == %@ OR label == %@ OR label == %@", "Copy", "Copy Link", "拷贝", "复制")).firstMatch
        let presented=copy.waitForExistence(timeout: 30)
        if !presented {
            let attachment=XCTAttachment(screenshot:XCUIScreen.main.screenshot());attachment.name="share-device-after-wait";attachment.lifetime = .keepAlways;add(attachment)
            print("NATIVE_SHARE_AX " + app.debugDescription)
        }
        XCTAssertTrue(presented, "Actual native share actions must appear")
        screenshot("native-public-share-sheet")
        var dismissed=false
        for label in ["关闭", "Close", "取消", "Cancel"] {
            let close=app.buttons[label].firstMatch
            if close.waitForExistence(timeout: 2) { close.tap(); dismissed=true; break }
        }
        // iOS 27 presents a compact popover with no Close button. Its measured
        // window centre is outside the bottom popover; XCTest taps the app frame.
        if !dismissed { app.tap() }
        let gone=XCTNSPredicateExpectation(predicate:NSPredicate(format:"exists == false"),object:copy)
        XCTAssertEqual(XCTWaiter.wait(for:[gone],timeout:10),.completed)
        wait("product-folder-recent")
        XCTAssertFalse(app.staticTexts["分享成功"].exists); screenshot("native-share-cancelled")
    }
    func testTwentyMinuteStability() throws {
        app.terminate(); app.launch(); open(""); try login()
        let started = Date(); var cycles = 0, backgrounds = 0; var restarted = false
        while Date().timeIntervalSince(started) < 1200 {
            let elapsed = Date().timeIntervalSince(started)
            if backgrounds < 5 && elapsed >= Double((backgrounds + 1) * 190) {
                XCUIDevice.shared.press(.home); Thread.sleep(forTimeInterval: 3); app.activate(); backgrounds += 1
            }
            if !restarted && elapsed >= 600 { app.terminate(); app.launch(); open(""); restarted = true }
            tap("bottom-nav-store"); wait("store-search"); tap("store-category-open"); wait("store-filter-panel"); tap("store-category-open")
            tap("bottom-nav-home"); wait("home-bottom-nav"); cycles += 1
            print("NATIVE_STABILITY elapsed=\(Int(Date().timeIntervalSince(started))) cycles=\(cycles) backgrounds=\(backgrounds) restarted=\(restarted)")
        }
        XCTAssertEqual(backgrounds, 5); XCTAssertTrue(restarted); screenshot("stability-final")
    }
    func testLargeFontAuxiliaryKeyboardReachability() throws {
        app.terminate(); app.launch(); open("settings")
        XCTAssertTrue(app.buttons["隐私协议"].waitForExistence(timeout: 30)); app.buttons["隐私协议"].tap()
        let scroll=element("support-scroll"),heading=app.staticTexts["阅读与同意"].firstMatch
        XCTAssertTrue(heading.waitForExistence(timeout: 30))
        for _ in 0..<8 where !scroll.frame.contains(heading.frame) { scroll.swipeUp() }
        XCTAssertTrue(scroll.frame.contains(heading.frame)); screenshot("large-font-privacy")
        open("password-recovery"); tap("recovery-account"); element("recovery-account").typeText("native-font-check")
        for key in ["return", "Return", "done", "Done", "完成"] where app.keyboards.buttons[key].exists { app.keyboards.buttons[key].tap(); break }
        for _ in 0..<8 where !element("recovery-request").isHittable { app.scrollViews.firstMatch.swipeUp() }
        XCTAssertTrue(element("recovery-request").isHittable); screenshot("large-font-recovery")
    }
}
