import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import pkg from "../../package.json";

const projectConfigSource = readFileSync(resolve("project.config.js"), "utf8");
const apiCss = readFileSync(resolve("site/api.css"), "utf8");
const siteCss = readFileSync(resolve("site/site.css"), "utf8");
const pwaSource = readFileSync(resolve("site/pwa.ts"), "utf8");

describe("project delivery configuration", () => {
  it("keeps package and site build boundaries separate", () => {
    expect(pkg.main).toBe("./dist/index.cjs");
    expect(pkg.module).toBe("./dist/index.js");
    expect(pkg.exports["./styles.css"]).toBe("./dist/styles.css");
    expect(pkg.files).toEqual([ "dist", "LICENSE", "README.md" ]);
    expect(Object.keys(pkg.dependencies).sort()).toEqual([ "mazey", "react", "react-dom" ]);
    expect(Object.values(pkg.dependencies).every((version) => typeof version === "string")).toBe(true);
    expect(pkg.devDependencies).not.toHaveProperty("mazey");
    expect("peerDependencies" in pkg).toBe(false);
    expect(projectConfigSource).toContain("const basePath = siteUrl.pathname.endsWith(\"/\")");
    expect(projectConfigSource).toContain("https://www.npmjs.com/package/mazey-ui");
  });

  it("uses the requested GitHub Actions without package-manager caching", () => {
    const pages = readFileSync(resolve(".github/workflows/pages.yml"), "utf8");
    const publish = readFileSync(resolve(".github/workflows/publish-npm.yml"), "utf8");
    for (const workflow of [ pages, publish ]) {
      expect(workflow).toContain("actions/checkout@v7");
      expect(workflow).toContain("actions/setup-node@v7");
      expect(workflow).toContain("package-manager-cache: false");
      expect(workflow).toContain("npm install");
      expect(workflow).not.toMatch(/npm ci|actions\/cache|cache-dependency-path|cache:\s*(?:npm|pnpm)/);
    }
    expect(pages).toContain("actions/configure-pages@v6");
    expect(pages).toContain("actions/upload-pages-artifact@v5");
    expect(pages).toContain("actions/deploy-pages@v5");
    expect(publish).toContain("github.event_name == 'push'");
    expect(publish).toContain("refs/heads/release/v");
    expect(publish).toContain("node --input-type=commonjs -p");
    expect(publish).toContain(">> \"$GITHUB_OUTPUT\"");
    expect(publish).not.toContain("$(node -p");
    expect(publish).toContain("environment: npm");
    expect(publish).toContain("if ! echo \"$output\" | grep -q \"E404\"; then");
    expect(publish).not.toMatch(/NPM_TOKEN|NODE_AUTH_TOKEN/);
    const [ validateJob, publishJob ] = publish.split("\n  publish:\n");
    expect(validateJob).not.toContain("id-token: write");
    expect(publishJob).toMatch(/permissions:\s*\n\s+contents: read\s*\n\s+id-token: write/);
    expect(publishJob).toContain("npm publish --access public");
  });

  it("keeps the TypeDoc toolbar responsive without update prompts", () => {
    expect(siteCss).not.toContain("pwa-update");
    expect(apiCss).toMatch(/\.site-project-links\s*\{[^}]*flex:\s*1[^}]*min-width:\s*0[^}]*overflow-x:\s*auto/s);
    expect(apiCss).not.toContain("site-pwa-update");
    expect(apiCss).toContain(".site-project-links a:not(:first-child)");
  });

  it("leaves service-worker update activation to the browser", () => {
    expect(pwaSource).not.toMatch(/updatefound|controllerchange|SKIP_WAITING/);
    expect(pwaSource).not.toContain("location.reload");
  });
});
