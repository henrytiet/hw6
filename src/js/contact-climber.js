/*
  contact-climber.js: a climber on the contact page's gym boulder.

  The route has one hold per required field (name, email, message). Each
  time a field becomes valid, the climber reaches one hand to the next hold
  and the feet follow onto the hold that hand just left. The last hold is
  the top, where the other hand matches. If a field becomes invalid again,
  the climber downclimbs one hold. It's decoration only (the boulder is
  aria-hidden); the form itself works the same with or without it.

  How the moves look natural, borrowed from how people climb a route:
    - one limb moves at a time, so three points stay on the wall
    - feet step up onto holds the hands have just left
    - the hips stay close to the wall and follow the feet
    - knees and elbows bend outward, like a climber's "frog" position

  Geometry is in the SVG's user coordinates (see the viewBox in contact.njk). Each limb is two
  segments (upper arm + forearm, thigh + shin); the elbow or knee is found
  with two-bone inverse kinematics (the law of cosines).
*/

(function () {
    const svg = document.querySelector("#route");
    const form = document.querySelector("#contact-form");
    if (!svg || !form) {
        return;
    }

    const SVG_NS = "http://www.w3.org/2000/svg";

    // Body proportions (SVG units)
    const ARM = [44, 42];      // upper arm, forearm
    const LEG = [54, 52];      // thigh, shin
    const TORSO = 72;          // hip center to shoulder center
    const SHOULDER = 24;       // half the shoulder width
    const HIP = 14;            // half the hip width
    const MOVE_MS = 560;       // one limb's move
    const PAUSE_MS = 110;      // pause between moves

    // Fields that move the climber, in no particular order: progress is
    // simply how many of them are valid right now.
    const fields = ["#name", "#email", "#comments"]
        .map((selector) => document.querySelector(selector))
        .filter(Boolean);

    // Where a hand or foot goes on each hold: read from the hold's
    // translate() in the markup, so moving a hold there moves it here too.
    // Hands grip just above a hold's center; feet stand just on top.
    const holds = {};
    svg.querySelectorAll("[data-hold]").forEach((group) => {
        const match = /translate\(\s*([\d.]+)[ ,]+([\d.]+)/.exec(group.getAttribute("transform"));
        if (match) {
            holds[group.dataset.hold] = { x: Number(match[1]), y: Number(match[2]) };
        }
    });

    function gripPoint(limb, holdName) {
        const hold = holds[holdName];
        const lift = limb.endsWith("h") ? 6 : 5;
        return { x: hold.x, y: hold.y - lift };
    }

    // The route: starting position, then one new hold per valid field.
    // Each step is a hand reaching the new hold, then the feet stepping up
    // onto holds the hands have left. lh/rh = left/right hand, lf/rf = feet.
    const START = { lh: "A", rh: "B", lf: "f1", rf: "f2" };
    const STEPS = [
        [["lh", "C"], ["lf", "A"]],                               // hold 1
        [["rh", "D"], ["rf", "B"]],                               // hold 2
        [["lh", "T"], ["lf", "C"], ["rf", "D"], ["rh", "T"]]      // hold 3: top, match
    ];
    const STATUS = ["Fill out the form to climb", "Hold 1 of 3", "Hold 2 of 3", "Topped out! Hit send"];

    // Flatten the steps into one list of moves, remembering where each move
    // starts (so it can be reversed) and where each step ends.
    const moves = [];
    const stepEnds = [0];
    const placed = { ...START };
    STEPS.forEach((step) => {
        step.forEach(([limb, to]) => {
            moves.push({ limb, from: placed[limb], to });
            placed[limb] = to;
        });
        stepEnds.push(moves.length);
    });

    // Current hand and foot positions (animated) and progress through moves.
    const points = {};
    Object.keys(START).forEach((limb) => {
        points[limb] = gripPoint(limb, START[limb]);
    });
    let doneMoves = 0;
    let targetMoves = 0;
    let animating = false;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    /* ===== Drawing ===== */

    function el(name, attrs, parent) {
        const node = document.createElementNS(SVG_NS, name);
        Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
        parent.append(node);
        return node;
    }

    // Seen from behind, so back to front: arms and legs reach away to the
    // wall, the torso and head are closest to us.
    const climber = el("g", { class: "climber" }, svg);
    const parts = {};
    ["lh", "rh"].forEach((arm) => {
        parts[arm] = {
            upper: el("line", { class: "skin", "stroke-width": 10 }, climber),
            sleeve: el("line", { class: "tee", "stroke-width": 14 }, climber),
            lower: el("line", { class: "skin", "stroke-width": 9 }, climber),
            hand: el("circle", { class: "skin-fill", r: 6.5 }, climber)
        };
    });
    ["lf", "rf"].forEach((leg) => {
        const shade = leg === "lf" ? "pants" : "pants-dark";
        parts[leg] = {
            upper: el("line", { class: shade, "stroke-width": 19 }, climber),
            lower: el("line", { class: shade, "stroke-width": 17 }, climber),
            foot: el("rect", { class: "shoe", width: 18, height: 11, rx: 4 }, climber)
        };
    });
    const torso = el("path", { class: "tee-fill" }, climber);
    const belt = el("line", { class: "harness", "stroke-width": 7 }, climber);
    const chalkBag = el("rect", { class: "chalk-bag", width: 15, height: 18, rx: 4 }, climber);
    const neck = el("line", { class: "skin", "stroke-width": 10 }, climber);
    const earL = el("ellipse", { class: "skin-fill", rx: 4, ry: 6 }, climber);
    const earR = el("ellipse", { class: "skin-fill", rx: 4, ry: 6 }, climber);
    const head = el("circle", { class: "hair", r: 18 }, climber);
    const status = svg.querySelector("#route-status");

    function setLine(line, a, b) {
        line.setAttribute("x1", a.x.toFixed(1));
        line.setAttribute("y1", a.y.toFixed(1));
        line.setAttribute("x2", b.x.toFixed(1));
        line.setAttribute("y2", b.y.toFixed(1));
    }

    /* ===== Body placement ===== */

    // Places the hips from where the hands and feet are: centered between
    // them sideways, and as low as the arms allow while the feet still
    // reach (straight arms rest, bent legs push).
    function placeBody() {
        const hipX = (points.lh.x + points.rh.x + points.lf.x + points.rf.x) / 4;
        const reachLeg = (LEG[0] + LEG[1]) * 0.97;
        const reachArm = (ARM[0] + ARM[1]) * 0.97;
        let low = -Infinity;  // smallest hip y the feet allow
        let high = Infinity;  // largest hip y the hands allow
        [["lf", -1], ["rf", 1]].forEach(([leg, side]) => {
            const dx = points[leg].x - (hipX + side * HIP);
            low = Math.max(low, points[leg].y - Math.sqrt(Math.max(reachLeg ** 2 - dx ** 2, 0)));
        });
        [["lh", -1], ["rh", 1]].forEach(([arm, side]) => {
            const dx = points[arm].x - (hipX + side * SHOULDER);
            high = Math.min(high, points[arm].y + Math.sqrt(Math.max(reachArm ** 2 - dx ** 2, 0)) + TORSO);
        });
        const hipY = low + 0.6 * (high - low);

        // Lean the torso a little toward the hands
        const handsX = (points.lh.x + points.rh.x) / 2;
        const lean = Math.max(-16, Math.min(16, (handsX - hipX) * 0.5));
        const hip = { x: hipX, y: hipY };
        const shoulders = { x: hipX + lean, y: hipY - Math.sqrt(TORSO ** 2 - lean ** 2) };
        return { hip, shoulders };
    }

    // Two-bone IK: the joint between `root` and `target`, bent outward
    // (`side` -1 = left, +1 = right). Out of reach: the limb straightens.
    function joint(root, target, lengths, side) {
        const [a, b] = lengths;
        const dx = target.x - root.x;
        const dy = target.y - root.y;
        const d = Math.min(Math.hypot(dx, dy), a + b - 0.01);
        const base = Math.atan2(dy, dx);
        const bend = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
        const options = [base + bend, base - bend].map((angle) => ({
            x: root.x + a * Math.cos(angle),
            y: root.y + a * Math.sin(angle)
        }));
        // pick the joint further out to this limb's side
        const pick = side < 0
            ? (options[0].x < options[1].x ? options[0] : options[1])
            : (options[0].x > options[1].x ? options[0] : options[1]);
        // where the hand/foot actually ends up (stops short if out of reach)
        const angle = Math.atan2(target.y - pick.y, target.x - pick.x);
        const reach = Math.min(b, Math.hypot(target.x - pick.x, target.y - pick.y));
        return { joint: pick, end: { x: pick.x + reach * Math.cos(angle), y: pick.y + reach * Math.sin(angle) } };
    }

    function draw() {
        const { hip, shoulders } = placeBody();

        // unit vectors along the torso (up) and across it (right)
        const ux = (shoulders.x - hip.x) / TORSO;
        const uy = (shoulders.y - hip.y) / TORSO;
        const rx = -uy;
        const ry = ux;
        const across = (center, half, side) => ({ x: center.x + rx * half * side, y: center.y + ry * half * side });

        [["lh", -1], ["rh", 1]].forEach(([arm, side]) => {
            const root = across(shoulders, SHOULDER - 4, side);
            const { joint: elbow, end } = joint(root, points[arm], ARM, side);
            const p = parts[arm];
            setLine(p.upper, root, elbow);
            setLine(p.sleeve, root, { x: root.x + (elbow.x - root.x) * 0.45, y: root.y + (elbow.y - root.y) * 0.45 });
            setLine(p.lower, elbow, end);
            p.hand.setAttribute("cx", end.x.toFixed(1));
            p.hand.setAttribute("cy", end.y.toFixed(1));
        });

        [["lf", -1], ["rf", 1]].forEach(([leg, side]) => {
            const root = across(hip, HIP, side);
            const { joint: knee, end } = joint(root, points[leg], LEG, side);
            const p = parts[leg];
            setLine(p.upper, root, knee);
            setLine(p.lower, knee, end);
            p.foot.setAttribute("x", (end.x - 9).toFixed(1));
            p.foot.setAttribute("y", (end.y - 4).toFixed(1));
        });

        // Torso: a black tee, wider at the shoulders than the waist
        const sL = across(shoulders, SHOULDER + 2, -1);
        const sR = across(shoulders, SHOULDER + 2, 1);
        const wL = across(hip, HIP + 4, -1);
        const wR = across(hip, HIP + 4, 1);
        torso.setAttribute("d",
            `M${sL.x.toFixed(1)},${sL.y.toFixed(1)} L${sR.x.toFixed(1)},${sR.y.toFixed(1)} ` +
            `L${wR.x.toFixed(1)},${wR.y.toFixed(1)} L${wL.x.toFixed(1)},${wL.y.toFixed(1)} Z`);

        // Harness belt and chalk bag at the small of the back
        setLine(belt, across(hip, HIP + 5, -1), across(hip, HIP + 5, 1));
        chalkBag.setAttribute("x", (hip.x - 7.5).toFixed(1));
        chalkBag.setAttribute("y", (hip.y - 2).toFixed(1));

        // Neck and the back of the head (hair, with ears showing)
        const headCenter = { x: shoulders.x + ux * 26, y: shoulders.y + uy * 26 };
        setLine(neck, shoulders, headCenter);
        head.setAttribute("cx", headCenter.x.toFixed(1));
        head.setAttribute("cy", headCenter.y.toFixed(1));
        earL.setAttribute("cx", (headCenter.x - 17).toFixed(1));
        earL.setAttribute("cy", (headCenter.y + 2).toFixed(1));
        earR.setAttribute("cx", (headCenter.x + 17).toFixed(1));
        earR.setAttribute("cy", (headCenter.y + 2).toFixed(1));
    }

    /* ===== Moving ===== */

    function progress() {
        return fields.filter((field) => field.validity.valid).length;
    }

    function showStatus() {
        // Status follows the completed step, not the target
        const step = stepEnds.indexOf(doneMoves);
        if (step !== -1) {
            status.textContent = STATUS[step].toUpperCase();
        }
    }

    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

    // Animates one limb from one hold to another. The hand or foot comes
    // off the wall in a small outward arc, and the body re-balances on
    // every frame because placeBody() reads the current positions.
    function moveLimb(limb, fromHold, toHold) {
        const from = gripPoint(limb, fromHold);
        const to = gripPoint(limb, toHold);
        const side = limb.startsWith("l") ? -1 : 1;

        if (reduceMotion.matches) {
            points[limb] = to;
            draw();
            return Promise.resolve();
        }

        return new Promise((resolve) => {
            const start = performance.now();
            function frame(now) {
                const t = Math.min(1, (now - start) / MOVE_MS);
                const k = ease(t);
                const arc = Math.sin(Math.PI * t) * 12 * side;
                points[limb] = {
                    x: from.x + (to.x - from.x) * k + arc,
                    y: from.y + (to.y - from.y) * k
                };
                draw();
                if (t < 1) {
                    requestAnimationFrame(frame);
                } else {
                    setTimeout(resolve, PAUSE_MS);
                }
            }
            requestAnimationFrame(frame);
        });
    }

    // Works through moves one at a time until the climber reaches the
    // target, which may change while it climbs (typing fast, or clearing a
    // field to downclimb).
    async function climb() {
        if (animating) {
            return;
        }
        animating = true;
        while (doneMoves !== targetMoves) {
            if (doneMoves < targetMoves) {
                const move = moves[doneMoves];
                await moveLimb(move.limb, move.from, move.to);
                doneMoves += 1;
            } else {
                const move = moves[doneMoves - 1];
                await moveLimb(move.limb, move.to, move.from);
                doneMoves -= 1;
            }
            showStatus();
        }
        svg.classList.toggle("is-topped", doneMoves === moves.length);
        animating = false;
    }

    function update() {
        targetMoves = stepEnds[progress()];
        climb();
    }

    form.addEventListener("input", update);
    form.addEventListener("change", update);

    // Start on the start holds (or further up, if the browser refilled the form)
    draw();
    showStatus();
    update();
})();
