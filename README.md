# Online Exam — setup guide

You only do this once (about 15 minutes). After that, you make every exam from the teacher page.

**What you need:** a Google account (for the results sheet) and a free GitHub account (for the website).

---

## Part 1 — Make the results sheet (Google)

1. Go to **sheets.google.com** and create a new blank spreadsheet. Name it **Exam Results**.
2. In the menu, click **Extensions → Apps Script**.
3. Delete everything in the code box. Open the file **Code.gs** from this folder, copy all of it, and paste it in. Click the **Save** icon (💾).
4. Click **Deploy → New deployment**.
   - Click the gear ⚙ next to "Select type" and choose **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy**.
5. Google asks for permission. Click **Authorize access** and choose your account. If you see "Google hasn't verified this app", click **Advanced → Go to (project name) (unsafe)**. This is your own script, so it is safe.
6. Copy the **Web app URL**. It looks like `https://script.google.com/macros/s/AKfy…/exec`. You need it in Part 2.

## Part 2 — Put the website online (GitHub Pages)

1. Sign in at **github.com** (or create a free account).
2. Click **+ → New repository**. Name it `exam`, choose **Public**, and click **Create repository**.
3. Click **uploading an existing file**. Drag in these files: `index.html`, `teacher.html`, `style.css`, `common.js`, `config.js` (you don't need to upload Code.gs or this guide). Click **Commit changes**.
4. Click **config.js** in the list, then the ✏️ pencil icon. Paste your Web app URL between the quotes:
   `window.EXAM_SERVER = "https://script.google.com/macros/s/AKfy…/exec";`
   Click **Commit changes**.
5. Go to **Settings → Pages**. Under "Branch", choose **main** and **/ (root)**, then click **Save**.
6. Wait 1–2 minutes. Your site is at:
   - Students: `https://YOUR-USERNAME.github.io/exam/`
   - Teacher: `https://YOUR-USERNAME.github.io/exam/teacher.html`

## Part 3 — First login

1. Open the teacher page. Type the password you want to use and click **Log in**. You'll be asked to type it twice. **Never share it with students.**
2. Click **+ New exam**, add your questions, and click **Save exam**. You get an **exam code** (for example `AS77TH`).

---

## Classes and PINs

In the teacher page, open **My classes** → **+ New class**, give it a name and paste the student list (one name per line). Every student gets a 4-digit PIN. Click **Print PIN cards**, cut them out and hand them out. Editing the list keeps existing PINs; **New PIN** replaces one student's PIN.

In each exam, **Who can take this exam** is either *Only students in my classes* (students pick their class and name and type their PIN; 5 wrong PINs locks that name for 5 minutes) or *Anyone with the exam code* (students type their name). For class exams, Results shows who has **not started yet**.

## Calculator and formula sheet

Each exam has a **Calculator (scientific)** switch and a **Formula sheet** choice: the built-in AP Biology sheet, your own picture, or none. Students open both from buttons at the top of the exam. They stay inside the exam window, so using them never counts as leaving. The built-in sheet follows the current (2019-revised) College Board AP Biology Equations and Formulas sheet; compare it with your official copy once before the exam.

## Importing questions

**My exams → Import questions file** loads a questions file (.json) into the exam editor: questions, pictures and answer key. Nothing is saved until you check it and press **Save exam**. Multiple-choice answers can be pictures (graphs, cladograms): in the editor, click 🖼 next to a choice.

## Question types

- **Multiple choice (MCQ)** and **True / False**: marked automatically.
- **Short answer**: one written answer; you give the points.
- **⭐ Bonus** (a switch on any question type): points a student earns there are added to the score, but the question is not part of the exam total (e.g. 26 / 25). Students see “Bonus question — extra points” and may skip it. In the exam settings you can untick “Bonus points can raise a score above the total” to stop scores at the total.
- **Multiple-choice set**: one stem (passage, data table or picture) shown once, then parts (a), (b), (c)… Each part has its own question and points. A part is either **multiple choice** (its own choices and correct answer, graded automatically) or a **cladogram** (students draw it with the cladogram tool; you set the organisms, the drawing style and a rubric, and grade it in Results, Grade by question, or with Claude). Students must answer every part before the question turns green.
- **Free response (FRQ)**: a stem (scenario, data, optional picture) with parts (a), (b), (c)… Each part has its own points and answer type: **Written answer**, **Graph**, or **Written + graph**. With axes drawn, students can press **🔢 Axes** to give each axis a title and numbers (start at, count by, one number every 1–5 small squares); a box in the corner shows the x and y value under the mouse. In the editor you can also preset the axis numbers (x and/or y); anything you set is fixed for students, so leave it empty when choosing the scale is part of the question. For graph parts you can draw the x and y axes for students (with or without axis labels) or leave the paper blank so students draw and label everything themselves. Use **Try the graph tool** to see what students get.
- The graph tool is grid paper with: **Point**, **Line**, **Bar**, **Draw** (freehand), **Label** (type text such as axis titles, units, scale numbers and a key), **Eraser**, **Undo**, **Clear**, four colours for different data sets, and **Snap to grid**.
- **Cladogram** parts (or **Written + cladogram**): you can list the organisms (taxa) — students then get them as suggestions — or leave the list empty. Choose how students make it:
  - **Draw it** (default): like on paper. **Line** draws a branch (start or end on another line to branch off it), **Node** adds a branch point on a line, **Label** names the end of a line, **Trait** puts a red hash mark with a shared derived character on a line, plus **Move**, **Eraser**, **Undo** and **Clear**.
  - **Build it by joining groups**: students select organisms and press **Join**; the tool draws the cladogram.
- You grade each FRQ part in Results: the student's writing and graph appear under the part, with a points box for each part.

## Tools for students
- **Mark for review** (⚑ button): the question number gets a red corner, and the Submit window lists the marked questions.
- **Cross out** (✕ next to each choice): greys out a choice the student ruled out. Click ↺ to undo.
- **Bigger text** (A− / A+): remembered on that computer.
- **Time warnings**: a banner at 10 minutes and at 5 minutes left.
- **Glossary**: in the exam settings, write one term per line, like `allele = one version of a gene`. These words are underlined in the questions; students tap them to see the meaning. Don't explain answers here.

## Question order
With **Shuffle question order** on, every student gets their own order. **Keep the FRQs together at the end** (on by default) puts all free-response questions last, shuffled among themselves; everything else (multiple choice, sets, short answer) is shuffled before them. **Shuffle answer choices** shuffles the choices of every multiple-choice question and of every part of a set. With shuffling off, students see your order.

## Releasing scores to students
Students do **not** see their score when they submit. When you have checked the exams:
1. Open the exam's **Results** and, in the box at the top, choose what students may see: *Score only*, *Score and points for each question*, or *Score, points, their answers and the correct answers*. The fullest level also shows each written answer (text, graph or cladogram) next to “What was expected”, which is the rubric you wrote for that part, so write rubrics students can read. Press **Release scores**. (You are warned if some written answers are not graded yet, if students are still taking the exam, or if you show correct answers.)
2. Students open **…/scores.html** (also linked on the exam page and on the practice guide), type the exam code, choose their name and type their **PIN** — the same PIN they used for the exam. PIN cards now say to keep the card for this.
3. To keep one student's score back (e.g. you still need to talk to them), open the student in Results and tick **🔒 Hold back this student's score**.
4. **Hide scores again** takes the scores away again at any time.
This works for exams where students sign in with class + PIN. For exams with "anyone with the code", give students their scores yourself.

## Curving scores
In an exam's **Results**, the **📈 Curve** box above the release box curves the scores. Choose **Square root curve** and type the class average you want (for example 73). The site picks the curve that gives that average: each student's percent becomes k × √percent. Nobody's score goes down, nobody passes 100%, and the order of students stays the same. Students who left the window (FAIL) are not counted. Click **Save curve**.
- The table shows each student's curved percent under their score. The CSV gets two more columns: **Curved score** and **Curved percent**.
- On the score page, students see their curved score, with their score before the curve under it.
- If you change points after saving the curve, the box tells you the new average. Click **Save changes** to fit the curve again.
- To remove the curve, choose **No curve** and save.

Students marked "Taking the exam" or "Allowed to continue" can't see a score. Click **End their exams** (or **⏹ End this student's exam** in one student's row) to end these exams with the answers saved so far. Only do this when nobody is still taking the exam.

## Adding questions to an existing exam
Open the exam in the editor and click **+ Add questions from a file** (next to the other "+ …" buttons). Choose any questions file (an import file, or one made with ⤓ Export). Tick the questions you want; questions that are already in the exam are unticked and marked “already in exam”. They are added at the end; your exam’s title, time, classes and settings stay the same. Glossary terms from the file that your exam does not have can be added too. Press **Save exam** afterwards.

## Practice link for students
Your site has a third link: **…/practice.html** (it is on the teacher page under “🎓 Practice link”).
- Share it before exam day (class, home, WhatsApp). No code or PIN is needed.
- It explains how to start the exam, the rule about leaving the window, what to do after a power cut, and every tool.
- **Start the practice test** opens 10 short questions, each one teaching one tool (cross-out, mark for review, glossary, enlarging pictures, picture answers, calculator, formula sheet, typing, graphing, cladogram), with a 💡 tip.
- Students may try leaving the window: they see what would happen, but nothing bad happens in practice.
- At the end they see their multiple-choice score and example answers.
- Nothing is sent to the server, nothing is saved, and it never appears in your results.
- To change the practice questions, edit `practice-exam.js`.

## Teacher tools
- **👁 Preview as student**: in the editor or on the exam card. Opens the exam exactly as students see it. Nothing is saved, and answers and rubrics are not sent to the preview.
- **Editor autosave**: unsaved changes are kept on this computer. If the browser closes, open the same exam again (or + New exam) and choose **Yes, restore**.
- **Extra time**: in *My classes*, put minutes in **Extra time** for a student who needs it; they get it in every exam. During an exam, open the student in Results and press **⏱ Give extra time**. The student sees a message within about a minute.
- **⤓ Export**: saves the exam as a file (backup, or import it into another account).
- **🖨 Print**: a paper copy with lines for written answers, grid paper for graphs and a box for cladograms. Tick the box to add the answer key and rubrics at the end.
- **📊 Question report** (Results): percent correct per question, which choice students picked, and the most common wrong answer. Red = under half correct.
- **✍ Grade by question** (Results): one FRQ part at a time for the whole class, with the rubric at the top. Type the points and press Enter to jump to the next student.

## How many students at once?

Google lets your exam server run 30 requests at the same moment. Students only talk to the server for a split second when they save, so this is enough for about 70 students working together: each student's saves go straight to their own row without waiting for anyone else, and if the server is ever busy, the student's page quietly tries again (students don't see an error and nothing is lost: answers are always kept on the computer first).

**Before exam day, run the Server check** (teacher page → My exams → bottom of the page). Virtual students open a temporary copy of an exam, press Start, save answers and submit, like real students; the copy is deleted at the end. You can change every setting:
- **Preset**: *Real exam day* or *Stress test (harder than real)*.
- **Exam to copy**: 20 simple questions, or a copy of one of your exams (pictures make it heavier to open: the most realistic choice).
- **Virtual students**, **classes** and **time between class starts** (e.g. 9th grade, then 10th grade 5 minutes later).
- **Start rush**: how many seconds one class takes to press Start.
- **Exam length**, **how often each student saves**, **% of students typing FRQ answers** (they save every 3–5 s) and **how long typed answers are**.
- **% of students who lose internet** for 1–2 minutes and then send everything at once.
- **Students submit** all at the same moment (time runs out) or spread out.
The results show each step (open, start, save, submit) with average and slowest reply times and retries. For the most accurate result, run it from the computer lab at the time of day of the exam. Your last settings are remembered.

On exam day, if possible, let the two classes press **Start** a minute or two apart.

## Grading FRQs with Claude

1. In the exam editor, open **Rubric / scoring guide** under each FRQ part (and short-answer question) and write what earns each point. Students never see it.
2. After the exam, in **Results**, click **1 · Download FRQ answers**. You get one file with every student's written answers, graphs and cladograms, the questions and your rubrics (names are optional).
3. Upload that file to Claude and ask it to grade the FRQs. Claude sends back a points file.
4. Click **2 · Import FRQ points**. Review the suggestions (⚠ = Claude was unsure), untick or change any, and press **Apply**. By default, parts you already graded yourself are not changed. Claude's reason appears under each answer, and you can still change any score.

## On exam day

1. On each lab computer, open the **student link** in **Chrome or Edge**.
2. In the teacher page, open the exam (**Closed → click to open**) and write the code on the board.
3. Students type the code and their name, then press **Start exam**. The exam goes full screen.
4. Watch the **Results** page. It updates every 10 seconds: who is working, who finished, and who was kicked out.
5. When everyone is done, **close** the exam so nobody can start it later.

**If the power goes out**, nobody fails. When it comes back, students open the student link again (on another computer they type the same exam code and name). Their screen asks for a **rejoin code**. A yellow box appears at the top of your Results page with each waiting student's own 4-digit code. If the cut was real, tell the student their code. Each code works once, and the student's time stays paused until they type it. If you think a student left on purpose, don't give the code. You can then delete the attempt or leave it as it is.

**If a student is kicked out by accident** (for example, a pop-up appeared), open their row in Results and click **Let student continue**. Their screen unlocks by itself within a few seconds. If their computer crashed, they can go to another computer and type the same code and name.

**To let a student start over completely**, click **Delete attempt** in their row.

## Good to know

- **Power or internet cuts:** every answer is saved on the computer and online as soon as the student clicks it, and again on every Next/Back. If the internet drops, students keep working and the answers are sent when it comes back. If the power goes out, the student opens the student link again (same computer or another one) and continues from the same question after you give them their rejoin code. The time the computer was off is not counted. The Results page shows "No connection" for computers that went quiet, and how many times each student came back.
- If a computer is broken and the student moves to another one, they may need to wait 2 minutes before logging in again (this stops two computers using the same name at once).
- The correct answers never leave your Google Sheet. Students cannot find them in the web page.
- Students can only start an exam while it is **open**. Keep it closed until the exam begins, and close it afterwards. This also stops students from seeing the questions early.
- Each name can only take an exam once (unless you delete the attempt).
- Keep pictures small and few (a few per exam is fine). Many big pictures make the exam slower to load.
- A web page cannot physically block Alt+Tab or Ctrl+Alt+Del. It detects the moment a student leaves and ends their exam. Keep watching the room. For a complete lockdown, you can open the student link inside the free **Safe Exam Browser**.

## If you change Code.gs later

In Apps Script, click **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. The URL stays the same.
