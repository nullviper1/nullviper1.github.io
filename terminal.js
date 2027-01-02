// Small command prompt on the front page. Everything it prints is set as text, never as HTML.
(() => {
  const out = document.querySelector(".term-out");
  const form = document.querySelector(".term form");
  const input = form.querySelector("input");
  const past = [];
  let at = 0;
  let projects = [];
  let projectStatus = "loading";

  const print = (text, cls) => {
    const line = document.createElement("div");
    if (cls) line.className = cls;
    line.textContent = text;
    out.append(line);
    out.scrollTop = out.scrollHeight;
  };
  const go = (url) => { print("opening " + url); window.open(url, "_blank", "noopener"); };
  const names = () => projects.map((p) => p.name);

  function projectListReady() {
    if (projectStatus === "ready") return true;
    print(projectStatus === "loading"
      ? "The project list is loading. Try again shortly."
      : "The project list did not load. Refresh to try again.");
    return false;
  }

  const commands = {
    help: () => print("whoami       who runs this\nprojects     list the tools\nshow <name>  what it measured\nopen <name>  go to the repo\npaper        read the paper\nstudio       SecureOps AI Studio\ncontact      where to reach me\nclear        empty the screen"),
    whoami: () => print("nullviper. I break access checks: AI agents, machine identities, APIs, supply chain. Still building."),
    projects: () => {
      if (!projectListReady()) return;
      if (!projects.length) print("No projects available.");
      else projects.forEach((p) => print((p.flagship ? "* " : "  ") + p.name, p.flagship ? "hot" : ""));
    },
    ls: () => commands.projects(),
    paper: () => { location.href = "research/"; },
    studio: () => go("https://secureopsaistudio.pages.dev/"),
    contact: () => print("Mail    security@nullviper1.in\nX       @nullviperad\nGitHub  nullviper1"),
    clear: () => out.replaceChildren(),
    sudo: () => print("denied. The check runs at the write, not at the prompt.", "hot"),
    show: (name) => find(name, (p) => { print(p.summary); if (p.result) print(p.result, "hot"); }),
    open: (name) => find(name, (p) => go(p.repo)),
  };

  function find(name, use) {
    if (!projectListReady()) return;
    const hit = projects.find((p) => p.name.toLowerCase() === (name || "").toLowerCase());
    if (hit) use(hit);
    else print(name ? `no project called ${name}. Type projects to list them.` : "Add a project name, for example: show waiver-scope");
  }

  function run(text) {
    const line = text.trim().slice(0, 200);
    if (!line) return;
    past.push(line);
    at = past.length;
    print("$ " + line, "cmd");
    const [name, arg] = line.split(/\s+/);
    const key = name.toLowerCase();
    if (Object.hasOwn(commands, key)) commands[key](arg);
    else print(`${name}: not found. Type help.`);
  }

  form.addEventListener("submit", (e) => { e.preventDefault(); run(input.value); input.value = ""; });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      at = Math.max(0, Math.min(past.length, at + (e.key === "ArrowUp" ? -1 : 1)));
      input.value = past[at] || "";
    } else if (e.key === "Tab" && /^(show|open)\s+\S/i.test(input.value)) {
      const [cmd, part] = input.value.split(/\s+/);
      const hit = names().find((n) => n.toLowerCase().startsWith(part.toLowerCase()));
      if (hit && hit !== part) { e.preventDefault(); input.value = `${cmd} ${hit}`; }
    }
  });
  document.querySelectorAll(".quick button").forEach((b) => b.addEventListener("click", () => run(b.textContent)));

  fetch("projects.json").then((r) => {
    if (!r.ok) throw new Error("Project request failed");
    return r.json();
  }).then((d) => {
    if (!Array.isArray(d?.projects)) throw new Error("Invalid project list");
    projects = d.projects;
    projectStatus = "ready";
  }).catch(() => {
    projectStatus = "failed";
    projectListReady();
  });
  document.querySelector(".term").hidden = false;
  run("help");
  out.scrollTop = 0;
})();
