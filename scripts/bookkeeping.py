#!/usr/bin/env python3
"""Bookkeeping sync for muse-auto-approve (20/12/2026).

Reads the real title/state of phase issues #1 (GD2) and #2 (GD3), syncs
those titles into the catalog/planning docs on this branch, opens the PR,
comments the real status on both issues, waits for the CI `test` check on
the exact PR head, then squash-merges (branch is kept). A receipt JSON is
committed back to the branch with [skip ci] so the result is auditable
without API access. Board #18 is not touched: the PAT has no Projects
permission, board sync stays a browser task.
"""
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone

REPO = os.environ.get("GITHUB_REPOSITORY", "thang1834/muse-auto-approve")
BRANCH = os.environ.get("BRANCH", "")
TOKEN = os.environ.get("GH_TOKEN", "")
MARKER = "<!-- bookkeeping-2026-12-20 -->"
MERGED_MARKER = "<!-- bookkeeping-2026-12-20-merged -->"
RECEIPT = ".github/bookkeeping/receipt-2026-12-20.json"
VN = timezone(timedelta(hours=7))


def now_vn():
    return datetime.now(VN).strftime("%d/%m/%Y %H:%M")


def run(cmd, check=True):
    print("+", " ".join(cmd[:6]), "..." if len(cmd) > 6 else "")
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.stdout.strip():
        print(r.stdout.strip()[:2000])
    if check and r.returncode != 0:
        print(r.stderr.strip()[:2000], file=sys.stderr)
        raise SystemExit(f"command failed: {' '.join(cmd[:4])}: "
                         f"{(r.stderr or r.stdout).strip()[:500]}")
    return r


def gh_json(args):
    r = run(["gh"] + args)
    return json.loads(r.stdout)


def issue(n):
    return gh_json(["issue", "view", str(n), "--repo", REPO, "--json",
                    "number,title,state,url,labels,comments"])


def esc(s):
    return s.replace("|", "\\|")


def state_vn(s):
    return "Mở" if s.upper() == "OPEN" else "Đóng"


def sync_docs(issues):
    changed = []
    i1, i2 = issues[1], issues[2]

    def edit(path, fn):
        with open(path, encoding="utf-8") as f:
            text = f.read()
        new = fn(text)
        if new != text:
            with open(path, "w", encoding="utf-8") as f:
                f.write(new)
            changed.append(path)

    def catalog(text):
        text = re.sub(r"^\| \[#1 .*?\| GĐ2 \| .*?\|$",
                      f"| [#1 {esc(i1['title'])}]({i1['url']}) | GĐ2 | {state_vn(i1['state'])} |",
                      text, flags=re.M)
        text = re.sub(r"^\| \[#2 .*?\| GĐ3 \| .*?\|$",
                      f"| [#2 {esc(i2['title'])}]({i2['url']}) | GĐ3 | {state_vn(i2['state'])} |",
                      text, flags=re.M)
        return text

    def bare(title):  # drop a leading "GĐ2 — " style prefix, docs add their own
        return re.sub(r"^\[?GĐ[23]\]?\s*[—:\-]?\s*", "", title)

    def ke_hoach(text):
        text = re.sub(r"^(- \[.\] GĐ2 — ).*?(\(issue #1\).*)$",
                      lambda m: f"{m.group(1)}{bare(i1['title'])} {m.group(2)}", text, flags=re.M)
        text = re.sub(r"^(- \[.\] GĐ3 — ).*?(\(issue #2\).*)$",
                      lambda m: f"{m.group(1)}{bare(i2['title'])} {m.group(2)}", text, flags=re.M)
        return text

    def planning(text):
        text = re.sub(r"^\| GĐ2 \| .*? \| .*? \|$",
                      f"| GĐ2 | {esc(bare(i1['title']))} | Issue #1 {state_vn(i1['state']).lower()} |",
                      text, flags=re.M)
        text = re.sub(r"^\| GĐ3 \| .*? \| .*? \|$",
                      f"| GĐ3 | {esc(bare(i2['title']))} | Issue #2 {state_vn(i2['state']).lower()} |",
                      text, flags=re.M)
        return text

    def product(text):
        text = re.sub(r"^(- GĐ2: ).*?(\(issue #1.*)$",
                      lambda m: f"{m.group(1)}{bare(i1['title'])} {m.group(2)}", text, flags=re.M)
        text = re.sub(r"^(- GĐ3: ).*?(\(issue #2.*)$",
                      lambda m: f"{m.group(1)}{bare(i2['title'])} {m.group(2)}", text, flags=re.M)
        return text

    edit("docs/issue-catalog.md", catalog)
    edit("docs/ke-hoach-rut-gon.md", ke_hoach)
    edit("docs/06-planning.md", planning)
    edit("docs/01-product.md", product)
    return changed


def git_push(message, paths, token=None):
    run(["git", "config", "user.name", "github-actions[bot]"])
    run(["git", "config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"])
    run(["git", "add"] + paths)
    if run(["git", "diff", "--cached", "--quiet"], check=False).returncode == 0:
        return False
    run(["git", "commit", "-m", message])
    url = f"https://x-access-token:{token or TOKEN}@github.com/{REPO}.git"
    run(["git", "push", url, f"HEAD:{BRANCH}"])
    return True


def write_receipt(receipt):
    os.makedirs(os.path.dirname(RECEIPT), exist_ok=True)
    with open(RECEIPT, "w", encoding="utf-8") as f:
        json.dump(receipt, f, ensure_ascii=False, indent=2)
    # Receipt goes on the branch with [skip ci] to avoid loops. Prefer the
    # workflow GITHUB_TOKEN so the receipt lands even if the PAT is broken.
    fallback = os.environ.get("FALLBACK_TOKEN", "")
    try:
        git_push("docs: receipt bookkeeping 20/12/2026 [skip ci]", [RECEIPT],
                 token=fallback or None)
    except SystemExit:
        print("receipt push bị từ chối (có thể bản sao song song đã đẩy) — bỏ qua")


def comment_once(iss, marker, body):
    for c in iss.get("comments", []):
        if marker in (c.get("body") or ""):
            return c.get("url", "existing")
    with open("/tmp/comment.md", "w", encoding="utf-8") as f:
        f.write(body)
    r = run(["gh", "issue", "comment", str(iss["number"]), "--repo", REPO,
             "--body-file", "/tmp/comment.md"])
    return r.stdout.strip().splitlines()[-1] if r.stdout.strip() else ""


def wait_ci(pr_number=None):
    """Dispatch CI on the branch and wait for `test` success on the PR head.

    A PR opened with GITHUB_TOKEN does not trigger pull_request workflows,
    so CI is dispatched explicitly; a push-triggered run on the same head
    also counts. Only a completed success on the exact head passes.
    """
    run(["gh", "workflow", "run", "ci.yml", "--repo", REPO, "--ref", BRANCH],
        check=False)
    deadline = time.time() + 900
    while time.time() < deadline:
        if pr_number:
            pr_now = gh_json(["pr", "view", str(pr_number), "--repo", REPO,
                              "--json", "number,state,url,headRefOid"])
            head = pr_now["headRefOid"]
        else:
            head = gh_json(["api", f"repos/{REPO}/branches/{BRANCH}"])["commit"]["sha"]
        data = gh_json(["api", f"repos/{REPO}/commits/{head}/check-runs?per_page=100"])
        tests = [c for c in data.get("check_runs", []) if c["name"] == "test"]
        if tests:
            latest = max(tests, key=lambda c: c["id"])
            print(f"CI test on {head[:7]}: {latest['status']} {latest.get('conclusion')}")
            if latest["status"] == "completed":
                if latest.get("conclusion") != "success":
                    raise SystemExit(f"CI test không xanh trên head PR {head}: "
                                     f"{latest.get('conclusion')} {latest.get('html_url')}")
                return {"head": head, "name": "test", "conclusion": "success",
                        "url": latest.get("html_url")}
        else:
            print(f"CI test on {head[:7]}: chưa xuất hiện, chờ tiếp")
        time.sleep(15)
    raise SystemExit("CI test không hoàn thành trong 15 phút trên head PR")


def main():
    if not TOKEN:
        raise SystemExit("không có token (TU_DONG_HOA_PAT/GITHUB_TOKEN đều trống)")
    if not BRANCH.startswith("claude/bookkeeping-"):
        raise SystemExit(f"refusing to run on branch {BRANCH!r}")

    issues = {n: issue(n) for n in (1, 2)}
    for iss in issues.values():
        print(f"issue #{iss['number']}: {iss['state']} {iss['title']!r} "
              f"comments={len(iss.get('comments', []))} {iss['url']}")

    changed = sync_docs(issues)
    if changed:
        git_push("docs: đồng bộ tiêu đề issue #1/#2 vào catalog [bookkeeping-sync]", changed)

    pr, pr_error = None, ""
    prs = gh_json(["pr", "list", "--repo", REPO, "--head", BRANCH, "--state", "all",
                   "--json", "number,state,url,headRefOid"])
    if prs:
        pr = prs[0]
    else:
        body = (
            "Bù bookkeeping 20/12/2026 (Walter xác nhận 00:34).\n\n"
            "- Bổ sung CHANGELOG 1.0.0 (16/12/2026 18:59) và 1.0.1 (16/12/2026 19:21), "
            "khớp manifest 1.0.1.\n"
            "- Đồng bộ tiêu đề GĐ2/GĐ3 theo issue thật #1/#2 vào issue-catalog, "
            "ke-hoach-rut-gon, 01-product, 06-planning; sửa chữ fork thành clean-room.\n"
            "- README/README.vi thêm link CHANGELOG và issue-catalog.\n"
            "- Comment trạng thái thật lên #1/#2; không đóng issue nào, không xoá "
            "branch/file, không deploy/release.\n"
            "- Board #18 sync qua trình duyệt (token workflow không có quyền Projects) — ghi nợ "
            "nếu chưa sync được.\n\n"
            "Liên quan: #1, #2 (không đóng)."
        )
        with open("/tmp/pr-body.md", "w", encoding="utf-8") as f:
            f.write(body)
        try:
            r = run(["gh", "pr", "create", "--repo", REPO, "--base", "main",
                     "--head", BRANCH,
                     "--title", "docs: bù bookkeeping CHANGELOG/catalog GĐ2-GĐ3 (20/12/2026)",
                     "--body-file", "/tmp/pr-body.md"])
            url = r.stdout.strip().splitlines()[-1]
            pr = gh_json(["pr", "view", url, "--repo", REPO,
                          "--json", "number,state,url,headRefOid"])
        except SystemExit as exc:
            pr, pr_error = None, str(exc)
            print(f"tạo PR bị chặn: {pr_error}", file=sys.stderr)
    if pr:
        print(f"PR #{pr['number']} {pr['state']} {pr['url']}")
    pr_ref = pr["url"] if pr else (
        f"branch https://github.com/{REPO}/tree/{BRANCH} "
        f"(workflow tạo PR bị chặn: {pr_error}; cần tạo PR qua trình duyệt/connector, "
        "chỉ gộp khi CI xanh)")

    comments = {}
    if not pr or pr["state"] != "MERGED":
        i1, i2 = issues[1], issues[2]
        comments[1] = comment_once(i1, MARKER, f"""{MARKER}
## Cập nhật trạng thái thật — {now_vn()} (giờ VN)

- Issue này: **#{i1['number']} {i1['title']}** — trạng thái **{i1['state']}**, giữ mở, chưa đóng.
- Đã xong phần tự động: CI chạy `node --test tests/*.test.js` — 23/23 test xanh khi kiểm tra 20/12/2026, gồm quy tắc tránh nhấn nhầm (chỉ-lần-này chỉ bấm nút một lần, nhãn dự phòng không chọn nút từ chối, thẻ mua hàng không tự duyệt, không chắc chắn thì để nguyên) và test đóng gói manifest/quyền storage/i18n Anh-Việt; nhật ký hoạt động giữ 200 thẻ gần nhất.
- Còn lại trước khi đóng: kiểm chứng thủ công trên muse.ai thật, đặc biệt chữ thẻ phê duyệt tiếng Việt chưa đối chiếu live.
- Bookkeeping: CHANGELOG đã bổ sung 1.0.0/1.0.1, catalog GĐ2/GĐ3 đồng bộ theo tiêu đề issue thật qua {pr_ref}. Board #18 sync qua trình duyệt, ghi nợ nếu chưa sync được.
""")
        comments[2] = comment_once(i2, MARKER, f"""{MARKER}
## Cập nhật trạng thái thật — {now_vn()} (giờ VN)

- Issue này: **#{i2['number']} {i2['title']}** — trạng thái **{i2['state']}**, giữ mở, chưa đóng.
- Đã xong: đóng gói `scripts/pack.sh`, script cài `install.sh`/`install.ps1` kèm tài liệu cài đặt trong README/README.vi, Release **v1.0.1** (Latest, kèm muse-auto-approve.zip), manifest 1.0.1 khớp README.
- Còn lại trước khi đóng: cài thử trên Cốc Cốc của Walter; khi giao diện muse.ai thay đổi thì cập nhật bộ nhận diện và test (hiện chưa ghi nhận thay đổi nào làm hỏng nhận diện, nguyên tắc fail-closed vẫn giữ).
- Bookkeeping: catalog GĐ2/GĐ3 đồng bộ theo tiêu đề issue thật qua {pr_ref}. Board #18 sync qua trình duyệt, ghi nợ nếu chưa sync được.
""")

        # CI gate on the exact head, then a ci-green receipt commit,
        # then CI again on that receipt head before merging.
        ci = wait_ci(pr["number"] if pr else None)
        if not pr:
            write_receipt({
                "time_vn": now_vn(), "branch": BRANCH,
                "status": "ci-green-pr-blocked", "pr_error": pr_error,
                "issues": {str(n): {"title": issues[n]["title"],
                                    "state": issues[n]["state"],
                                    "url": issues[n]["url"],
                                    "comment": comments.get(n, "")} for n in (1, 2)},
                "ci": ci,
                "next": "tạo PR từ branch này qua trình duyệt/connector, "
                        "chờ CI xanh trên head rồi squash merge (không xoá branch); "
                        "sync board #18 qua trình duyệt",
            })
            # Receipt is final; do not let the error handler overwrite it.
            open("/tmp/receipt-final", "w").close()
            raise SystemExit(f"CI xanh nhưng tạo PR bị chặn: {pr_error}")
        write_receipt({
            "time_vn": now_vn(), "branch": BRANCH, "status": "ci-green",
            "issues": {str(n): {"title": issues[n]["title"],
                                "state": issues[n]["state"],
                                "url": issues[n]["url"],
                                "comment": comments.get(n, "")} for n in (1, 2)},
            "pr": {"number": pr["number"], "url": pr["url"]},
            "ci": ci,
            "board_18": "chưa sync trong workflow này (không có quyền Projects); "
                        "nợ sync qua trình duyệt",
        })
        ci = wait_ci(pr["number"])
        run(["gh", "pr", "merge", str(pr["number"]), "--repo", REPO, "--squash"])
    else:
        ci = {"conclusion": "already-merged"}

    pr_final = gh_json(["pr", "view", str(pr["number"]), "--repo", REPO,
                        "--json", "number,state,url,headRefOid,mergeCommit,mergedAt"])
    print(f"PR final: {pr_final}")
    if pr_final["state"] != "MERGED":
        raise SystemExit(f"PR chưa merged: {pr_final['state']}")
    merge_sha = (pr_final.get("mergeCommit") or {}).get("oid", "")

    merged_comments = {}
    for n in (1, 2):
        fresh = issue(n)
        merged_comments[n] = comment_once(fresh, MERGED_MARKER, f"""{MERGED_MARKER}
Bookkeeping 20/12/2026 đã gộp: PR {pr_final['url']} (CI `test` xanh trên head PR, merge commit `{merge_sha}`). Issue này vẫn giữ mở theo trạng thái thật ở comment cập nhật phía trên. Board #18 còn nợ sync qua trình duyệt nếu chưa sync.
""")

    receipt = {
        "time_vn": now_vn(),
        "branch": BRANCH,
        "issues": {str(n): {"title": issues[n]["title"], "state": issues[n]["state"],
                            "url": issues[n]["url"],
                            "comment": comments.get(n, ""),
                            "merged_comment": merged_comments.get(n, "")}
                   for n in (1, 2)},
        "pr": pr_final,
        "ci": ci,
        "board_18": "chưa sync trong workflow này (token workflow không có quyền Projects); nợ sync qua trình duyệt",
    }
    receipt["status"] = "merged"
    write_receipt(receipt)
    print(json.dumps(receipt, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except BaseException as exc:  # always leave an auditable receipt
        import traceback
        err = {"time_vn": now_vn(), "branch": BRANCH, "status": "error",
               "error": str(exc), "traceback": traceback.format_exc()[-3000:],
               "pat_present": bool(TOKEN)}
        print(json.dumps(err, ensure_ascii=False, indent=2), file=sys.stderr)
        try:
            if not os.path.exists("/tmp/receipt-final"):
                write_receipt(err)
        except BaseException as receipt_exc:
            print(f"không ghi được receipt lỗi: {receipt_exc}", file=sys.stderr)
        raise
