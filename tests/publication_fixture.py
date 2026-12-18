"""Exercise the replacement preview against isolated, synthetic online baselines."""
def preview(page, *ids):
    def serve(route):
        file = route.request.url.split("?")[0].split("/")[-1]
        i = file.split("-")[1][0]
        person = ("v" if file.startswith("vendor") else "p") + i
        package = dict(schemaVersion=1, batch="尚未發布", settings={}, tasks=[], features=[],
                       person=dict(id=person, name=person))
        if person.startswith("v"):
            package["vendorType"] = ["雜草垃圾", "砍樹", "圍籬"][int(i)-1]
        route.fulfill(json=package)

    page.route("https://raw.githubusercontent.com/Corry-Hsu/photosheet/main/data/**", serve)
    page.click("#dispatch-tools")
    page.wait_for_selector("[data-recipient]")
    assert page.locator("[data-recipient]").count() == 6
    assert page.locator("#dt-export").is_disabled()
    for person in ids:
        page.check(f"[data-recipient={person}]")
    page.select_option("#dt-mode", "replace")
    page.once("dialog", lambda d: d.accept())
    page.click("#dt-manager")
    page.wait_for_function('document.querySelector("#dt-status").textContent.includes("完整取代預覽")')
    page.once("dialog", lambda d: d.accept())
    page.click("#dt-export")
    page.wait_for_function("n => document.querySelectorAll('.dt-download').length === n", arg=len(ids))
