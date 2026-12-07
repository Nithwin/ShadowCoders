#!/usr/bin/env python3
"""End-to-end smoke test for the Go backend.

Usage:
  1. docker compose up -d
  2. SEED_ADMIN_EMAIL=admin@example.com SEED_ADMIN_PASSWORD=admin123 (compose defaults)
  3. python3 backend/scripts/smoke_test.py
"""
import json, urllib.request, urllib.error, http.cookiejar, time, io, uuid, sys

BASE = "http://localhost:8080/api/v1"
cj = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
results = []

def req(method, path, body=None, token=None, expect=None, raw=False, content_type="application/json"):
    url = BASE + path
    data = None
    headers = {}
    if body is not None:
        if raw:
            data = body
            headers["Content-Type"] = content_type
        else:
            data = json.dumps(body).encode()
            headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = "Bearer " + token
    r = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        resp = opener.open(r, timeout=60)
        status = resp.status
        txt = resp.read()
    except urllib.error.HTTPError as e:
        status = e.code
        txt = e.read()
    except Exception as e:
        results.append((f"{method} {path}", "EXC", str(e)))
        return None, None
    try:
        js = json.loads(txt) if txt else None
    except Exception:
        js = txt
    ok = (expect is None and 200 <= status < 300) or (expect is not None and status == expect)
    results.append((f"{method} {path}", "PASS" if ok else "FAIL", f"{status} {str(js)[:160]}"))
    return status, js

def check(name, cond, detail=""):
    results.append((name, "PASS" if cond else "FAIL", detail))

# --- auth ---
st, admin = req("POST", "/auth/login", {"email":"admin@example.com","password":"admin123"})
admin_tok = admin["accessToken"] if admin else None
check("admin token", bool(admin_tok), str(admin)[:100])

stu_email = f"student_{uuid.uuid4().hex[:8]}@example.com"
stu_reg = "22cs" + uuid.uuid4().hex[:5]
st, reg = req("POST", "/auth/register", {"email":stu_email,"password":"student123","name":"Student One","regNo":stu_reg}, expect=201)
st, stu = req("POST", "/auth/login", {"email":stu_email,"password":"student123"})
stu_tok = stu["accessToken"] if stu else None
check("student token", bool(stu_tok), str(stu)[:100])
me = req("GET", "/auth/me", token=stu_tok)
if me[1] and isinstance(me[1], dict):
    req("PATCH", "/auth/me", {"name":"Student One Updated","department":"CSE","year":3,"section":"A","githubUrl":"https://github.com/x"}, token=stu_tok)
    req("POST", "/auth/change-password", {"currentPassword":"student123","newPassword":"student1234"}, token=stu_tok)
    # switch back so later tokens still work (token remains valid)

# --- create exam ---
now = time.time()
def iso(ts):
    return time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(ts))
exam_body = {
    "title":"Smoke Test Exam","description":"api test","startAt":iso(now-3600),"endAt":iso(now+7200),
    "durationMins":60,"timingMode":"OVERALL_ONLY","sectionLockPolicy":"NONE","randomizeQuestions":False,
    "maxAttempts":3,"allowedLanguages":["python","javascript"],"enableProctoring":True,"releaseResults":True
}
st, exam = req("POST", "/admin/exams", exam_body, token=admin_tok, expect=201)
exam_id = exam["id"] if isinstance(exam, dict) else None
check("exam id", bool(exam_id), str(exam)[:120])
req("GET", "/admin/exams?page=1&pageSize=10&status=ALL", token=admin_tok)
req("GET", f"/admin/exams/{exam_id}", token=admin_tok)
req("PUT", f"/admin/exams/{exam_id}", {"durationMins":90}, token=admin_tok)
req("POST", f"/admin/exams/{exam_id}/assign", {"assignToAll":True}, token=admin_tok, expect=201)
req("POST", f"/admin/exams/{exam_id}/publish", token=admin_tok)

# --- questions ---
qs = {"questions":[
 {"type":"MCQ","prompt":"2+2?","order":1,"points":10,"options":[{"id":"a","text":"3"},{"id":"b","text":"4"}],"correctOptionIds":["b"]},
 {"type":"CODING","prompt":"print sum","order":2,"points":20,"starterCode":"","testcases":[{"input":"1 2\n","expectedOutput":"3\n","isHidden":False,"timeoutMs":2000}]},
 {"type":"ESSAY","prompt":"Write about testing","order":3,"points":10,"wordLimit":100},
]}
req("POST", f"/admin/exams/{exam_id}/questions", qs, token=admin_tok, expect=201)
st, qlist = req("GET", f"/admin/exams/{exam_id}/questions", token=admin_tok)
questions = qlist if isinstance(qlist, list) else []
mcq = next((q for q in questions if q["type"]=="MCQ"), None)
coding = next((q for q in questions if q["type"]=="CODING"), None)
essay = next((q for q in questions if q["type"]=="ESSAY"), None)
check("questions created", len(questions)==3, str(len(questions)))
if mcq:
    req("PUT", f"/admin/questions/{mcq['id']}", {"prompt":"2 + 2 = ?"}, token=admin_tok)
# sections
st, sections = req("GET", f"/admin/exams/{exam_id}/sections", token=admin_tok)
if isinstance(sections, list) and sections and coding:
    sec = sections[1] if len(sections)>1 else sections[0]
    req("POST", f"/admin/sections/{sec['id']}/questions", {"questions":[{"questionId":coding["id"],"order":1}]}, token=admin_tok, expect=201)
    req("PUT", f"/admin/sections/{sec['id']}", {"description":"Coding section"}, token=admin_tok)
st, newsec = req("POST", f"/admin/exams/{exam_id}/sections", {"title":"Extra Section","order":9,"description":"x"}, token=admin_tok, expect=201)
if isinstance(newsec, dict):
    req("DELETE", f"/admin/sections/{newsec['id']}", token=admin_tok)

# --- student exam flow ---
req("GET", "/student/exams?page=1&pageSize=10&filter=LIVE", token=stu_tok)
req("GET", f"/student/exams/{exam_id}", token=stu_tok)
st, attempt = req("POST", f"/student/exams/{exam_id}/start", token=stu_tok, expect=201)
attempt_id = attempt["id"] if isinstance(attempt, dict) else None
check("attempt id", bool(attempt_id), str(attempt)[:120])
if attempt_id and mcq:
    req("GET", f"/student/attempts/{attempt_id}/question/{mcq['id']}", token=stu_tok)
    req("POST", f"/student/attempts/{attempt_id}/responses", {"questionId":mcq["id"],"answer":{"chosenOptionIds":["b"]}}, token=stu_tok)
if attempt_id and coding:
    req("POST", f"/student/attempts/{attempt_id}/run-code", {"questionId":coding["id"],"code":"print(sum(map(int,input().split())))","language":"python","customInput":"1 2\n"}, token=stu_tok)
    req("POST", f"/student/attempts/{attempt_id}/responses", {"questionId":coding["id"],"answer":{"code":"print(sum(map(int,input().split())))","language":"python"}}, token=stu_tok)
if attempt_id and essay:
    req("POST", f"/student/attempts/{attempt_id}/responses", {"questionId":essay["id"],"answer":{"textAnswer":"Testing is important. "*30}}, token=stu_tok)
if attempt_id:
    req("GET", f"/student/attempts/{attempt_id}", token=stu_tok)
    req("POST", f"/student/attempts/{attempt_id}/submit", {"submissionReason":""}, token=stu_tok)
    req("GET", f"/student/attempts/{attempt_id}/results", token=stu_tok)
req("GET", "/student/attempts", token=stu_tok)
req("GET", f"/student/exams/{exam_id}/leaderboard", token=stu_tok)

# --- proctoring / reports ---
if attempt_id:
    req("POST", "/proctoring/events", {"attemptId":attempt_id,"eventType":"EYE_TRACKING_VIOLATION","severity":"high","description":"looked away","metadata":{"x":1}}, token=stu_tok)
    req("GET", f"/proctoring/events/{attempt_id}", token=stu_tok)
    req("GET", f"/proctoring/stats/{attempt_id}", token=stu_tok)
    req("GET", f"/proctoring/recent/{attempt_id}?limit=5", token=stu_tok)
if mcq:
    st, rep = req("POST", "/reports", {"questionId":mcq["id"],"examId":exam_id,"description":"typo"}, token=stu_tok, expect=201)
    rep_id = rep["data"]["id"] if isinstance(rep, dict) and rep.get("data") else None
    req("GET", "/reports", token=admin_tok)
    if rep_id:
        req("PATCH", f"/reports/{rep_id}/status", {"status":"RESOLVED"}, token=admin_tok)

# --- settings / notifications ---
req("GET", "/settings", token=stu_tok)
req("PUT", "/settings", {"theme":"dark","notifications":True}, token=stu_tok)
req("GET", "/notifications", token=stu_tok)
st, notifs = req("GET", "/notifications", token=stu_tok)

# --- points / redeem ---
req("GET", "/student/points", token=stu_tok)
req("GET", "/student/points/history?page=1&limit=20&type=ALL", token=stu_tok)
req("POST", "/admin/points/adjust", {"userId": (me[1]["id"] if me[1] and isinstance(me[1], dict) else ""), "points":500,"description":"test grant"}, token=admin_tok)
req("POST", "/admin/points/add-by-email", {"email":stu_email,"points":100,"description":"bonus"}, token=admin_tok)
req("POST", f"/admin/exams/{exam_id}/award-points", token=admin_tok)
st, item = req("POST", "/admin/redeem/items", {"name":"Leave Day","description":"one day","pointsCost":100,"itemType":"LEAVE"}, token=admin_tok, expect=201)
item_id = item["id"] if isinstance(item, dict) else None
req("GET", "/admin/redeem/items", token=admin_tok)
req("GET", "/student/redeem/items", token=stu_tok)
if item_id:
    req("PUT", f"/admin/redeem/items/{item_id}", {"description":"one paid day"}, token=admin_tok)
    st, order = req("POST", "/student/redeem/orders", {"itemId":item_id,"message":"please"}, token=stu_tok, expect=201)
    order_id = order["id"] if isinstance(order, dict) else None
    req("GET", "/student/redeem/orders", token=stu_tok)
    req("GET", "/admin/redeem/orders", token=admin_tok)
    if order_id:
        req("GET", f"/admin/redeem/orders/{order_id}", token=admin_tok)
        req("PUT", f"/admin/redeem/orders/{order_id}", {"status":"APPROVED","adminNotes":"ok"}, token=admin_tok)

# --- rubrics / evaluations ---
st, rubric = req("POST", "/admin/rubrics", {"name":"Essay Rubric","criteria":[{"id":"clarity","label":"Clarity","maxPoints":10}]}, token=admin_tok, expect=201)
rubric_id = rubric["id"] if isinstance(rubric, dict) else None
req("GET", "/admin/rubrics?page=1&pageSize=10", token=admin_tok)
if rubric_id:
    req("GET", f"/admin/rubrics/{rubric_id}", token=admin_tok)
    req("PUT", f"/admin/rubrics/{rubric_id}", {"name":"Essay Rubric v2"}, token=admin_tok)
if attempt_id:
    st, adm_attempt = req("GET", f"/admin/attempts/{attempt_id}", token=admin_tok)
    resp_id = None
    if isinstance(adm_attempt, dict) and adm_attempt.get("responses"):
        for _r in adm_attempt["responses"]:
            if (_r.get("question") or {}).get("type") == "ESSAY":
                resp_id = _r["id"]
                break
        if not resp_id:
            resp_id = adm_attempt["responses"][0]["id"]
    if resp_id:
        req("POST", f"/admin/responses/{resp_id}/evaluate", {"kind":"MANUAL","score":8,"comments":"good","isFinal":True}, token=admin_tok, expect=201)
        req("PUT", f"/grading/response/{resp_id}/override", {"score":9,"feedback":"override"}, token=admin_tok)
if rubric_id:
    req("DELETE", f"/admin/rubrics/{rubric_id}", token=admin_tok)

# --- admin attempts ---
req("GET", f"/admin/attempts/exam/{exam_id}?page=1&pageSize=20", token=admin_tok)
if attempt_id:
    req("GET", f"/admin/attempts/{attempt_id}", token=admin_tok)
    req("POST", f"/admin/attempts/{attempt_id}/re-evaluate", {"dryRun":True}, token=admin_tok)
    req("POST", f"/admin/attempts/{attempt_id}/apply-reevaluation", {"score":25,"maxScore":40,"responseUpdates":[]}, token=admin_tok)
req("POST", "/admin/attempts/resume", {"examId":exam_id,"resumeAll":True}, token=admin_tok)

# --- analytics ---
for p in ["analytics","analytics/statistics","analytics/questions","analytics/trends","analytics/time"]:
    req("GET", f"/admin/exams/{exam_id}/{p}", token=admin_tok)
req("GET", "/admin/analytics/leaderboard", token=admin_tok)
req("GET", "/admin/analytics/overview", token=admin_tok)
req("GET", "/student/analytics/insights", token=stu_tok)
req("GET", "/student/activity", token=stu_tok)
req("GET", "/student/stats", token=stu_tok)

# --- templates ---
st, tpl = req("POST", f"/admin/exams/{exam_id}/template", {"title":"Template 1","description":"d","isPublic":True}, token=admin_tok, expect=201)
tpl_id = tpl["id"] if isinstance(tpl, dict) else None
req("GET", "/admin/templates?page=1&pageSize=10&isPublic=true", token=admin_tok)
if tpl_id:
    req("GET", f"/admin/templates/{tpl_id}", token=admin_tok)
    req("POST", f"/admin/templates/{tpl_id}/exam", {"title":"From Template","startAt":iso(now-3600),"endAt":iso(now+7200)}, token=admin_tok, expect=201)
    req("DELETE", f"/admin/templates/{tpl_id}", token=admin_tok)

# --- assets (multipart) ---
def multipart(fields, filename="a.txt", content=b"hello"):
    boundary = "----b" + uuid.uuid4().hex
    out = io.BytesIO()
    for k,v in fields.items():
        out.write(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode())
    out.write(f"--{boundary}\r\nContent-Disposition: form-data; name=\"assetFile\"; filename=\"{filename}\"\r\nContent-Type: text/plain\r\n\r\n".encode())
    out.write(content)
    out.write(f"\r\n--{boundary}--\r\n".encode())
    return out.getvalue(), "multipart/form-data; boundary="+boundary

data, ct = multipart({"kind":"AUDIO"})
req("POST", "/admin/assets", data, token=admin_tok, expect=201, raw=True, content_type=ct)
data, ct = multipart({"kind":"AUDIO"})
req("POST", "/student/assets", data, token=stu_tok, expect=201, raw=True, content_type=ct)

# --- misc ---
req("POST", "/admin/ai/generate-questions", {"topic":"data structures","mcqCount":2,"codingCount":1,"essayCount":1}, token=admin_tok)
req("POST", "/generation/pool/bulk", {"topic":"graphs","count":1,"difficulties":["EASY"]}, token=admin_tok)
req("GET", f"/adaptive/{exam_id}/next-question", token=stu_tok)
req("POST", "/execution/run", {"code":"print(1+1)","language":"python","input":""}, token=stu_tok)
req("POST", "/grading/essay", {"responseId": resp_id} if 'resp_id' in dir() and resp_id else {"responseId":""}, token=admin_tok)
req("GET", "/queue/status", token=admin_tok)
req("GET", "/leetcode/stats", token=admin_tok)
req("GET", "/admin/system/resources", token=admin_tok)
req("GET", f"/admin/exams/{exam_id}/export", token=admin_tok)
req("POST", "/admin/attempts/reset", {"examId":exam_id,"resetAll":True}, token=admin_tok)

# --- cleanup exam ---
req("DELETE", f"/admin/exams/{exam_id}", token=admin_tok)

# summary
fails = [r for r in results if r[1] != "PASS"]
print(f"TOTAL {len(results)}  PASS {len(results)-len(fails)}  FAIL {len(fails)}")
for r in fails:
    print("FAIL:", r[0], "=>", r[2])
if not fails:
    print("ALL ENDPOINT CHECKS PASSED")
