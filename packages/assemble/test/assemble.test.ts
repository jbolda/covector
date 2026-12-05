import { assemble } from "../src";
import { captureError, describe, it } from "@effectionx/vitest";
import { expect } from "vitest";
import * as logTest from "../../../helpers/test-logger.ts";
import { logger } from "../../covector/src/index.ts";

const filePart = (filename: string) => ({
  filename,
  path: `.changes/${filename}`,
  extname: "",
  content: "",
});

const config = {
  pkgManagers: {
    javascript: {
      version: "lerna version ${ release.type } --no-git-tag-version --no-push",
      publish: "npm publish",
    },
  },
  packages: {
    assemble1: {
      path: "./packages/assemble1",
      manager: "javascript",
      dependencies: ["all"],
    },
    assemble2: {
      path: "./packages/assemble2",
      version: "lerna version ${ release.type }",
      dependencies: ["all"],
    },
    "@namespaced/assemble1": {
      path: "./packages/namespaced-assemble2",
      manager: "cargo",
      version: "cargo version ${ release.type }",
      publish: "cargo publish",
      dependencies: ["assemble1", "all"],
    },
    "@namespaced/assemble2": {
      path: "./packages/namespaced-assemble2",
      manager: "cargo",
      version: "cargo version ${ release.type }",
      publish: "cargo publish",
      dependencies: ["assemble2", "all"],
    },
    all: {
      version: true,
    },
  },
};

const configSpecial = {
  ...config,
  additionalBumpTypes: ["housekeeping", "workflows"],
};

const testTextOne = {
  ...filePart("testTextOne"),
  content: `
---
"assemble1": patch
"assemble2": patch
---
    
This is a test.
`,
};
const testTextTwo = {
  ...filePart("testTextTwo"),
  content: `
---
"assemble1": minor
"assemble2": patch
---
    
This is a test.
`,
};
const testTextThree = {
  ...filePart("testTextThree"),
  content: `
---
"assemble1": patch
"assemble2": major
---
    
This is a test.
`,
};
const testTextFour = {
  ...filePart("testTextFour"),
  content: `
---
"assemble1": patch
"@namespaced/assemble2": patch
---
    
This is a test. We might link out to a [website](https://www.jacobbolda.com).
`,
};
const testTextFive = {
  ...filePart("testTextFive"),
  content: `
---
"all": minor
---
  
This is a test.
`,
};
const testTextSpecialOne = {
  ...filePart("testTextSpecialOne"),
  content: `
---
"assemble1": housekeeping
"assemble2": workflows
---
  
This is a test.
`,
};
const testTextSpecialTwo = {
  ...filePart("testTextSpecialTwo"),
  content: `
---
"assemble1": patch
"assemble2": workflows
"@namespaced/assemble2": explosions
---
  
This is a test.
`,
};

describe("assemble", () => {
  describe("assemble changes", () => {
    it("runs", function* () {
      yield* logTest.useCapturedLogger();

      const assembled = yield* assemble({
        logger: logger.operations,
        files: [testTextOne, testTextTwo, testTextThree, testTextFour],
      });
      expect(assembled).toMatchSnapshot();
    });

    it("assembles deps", function* () {
      const log = yield* logTest.useCapturedLogger();

      const assembled = yield* assemble({
        logger: logger.operations,
        files: [testTextFive],
      });
      expect(assembled).toMatchSnapshot();
    });
  });

  describe("assemble changes in preMode", () => {
    it("with no existing changes", function* () {
      const log = yield* logTest.useCapturedLogger();

      const assembled = yield* assemble({
        logger: logger.operations,
        files: [testTextOne, testTextTwo, testTextThree, testTextFour],
        preMode: { on: true, prevFiles: [] },
      });
      expect(assembled.releases).toMatchObject({
        "@namespaced/assemble2": { type: "prepatch" },
      });
      expect(assembled.releases).toMatchObject({
        assemble1: { type: "preminor" },
      });
      expect(assembled.releases).toMatchObject({
        assemble2: { type: "premajor" },
      });
      expect(assembled).toMatchSnapshot();
    });

    it("with existing changes that upgrade", function* () {
      const log = yield* logTest.useCapturedLogger();

      const assembled = yield* assemble({
        logger: logger.operations,
        files: [testTextOne, testTextTwo, testTextThree, testTextFour],
        preMode: { on: true, prevFiles: [testTextOne.path] },
      });
      expect(assembled.changes).not.toEqual(
        expect.arrayContaining([
          {
            releases: { assemble1: "patch", assemble2: "patch" },
            summary: "This is a test.",
          },
        ]),
      );
      expect(assembled.releases).toMatchObject({
        "@namespaced/assemble2": { type: "prepatch" },
      });
      expect(assembled.releases).toMatchObject({
        assemble1: { type: "preminor" },
      });
      expect(assembled.releases).toMatchObject({
        assemble2: { type: "premajor" },
      });
      expect(assembled).toMatchSnapshot();
    });

    it("with existing changes with the same bump", function* () {
      const log = yield* logTest.useCapturedLogger();

      const assembled = yield* assemble({
        logger: logger.operations,
        files: [testTextOne, testTextTwo, testTextFour],
        preMode: { on: true, prevFiles: [testTextOne.path] },
      });
      expect(assembled.changes).not.toEqual(
        expect.arrayContaining([
          {
            releases: { assemble1: "patch", assemble2: "patch" },
            summary: "This is a test.",
          },
        ]),
      );
      expect(assembled.releases).toMatchObject({
        "@namespaced/assemble2": { type: "prepatch" },
      });
      expect(assembled.releases).toMatchObject({
        assemble1: { type: "preminor" },
      });
      expect(assembled.releases).toMatchObject({
        assemble2: { type: "prerelease" },
      });
      expect(assembled).toMatchSnapshot();
    });

    it("with existing changes and a first bump", function* () {
      const log = yield* logTest.useCapturedLogger();

      const assembled = yield* assemble({
        logger: logger.operations,
        files: [testTextOne, testTextTwo],
        preMode: { on: true, prevFiles: [testTextOne.path] },
      });
      expect(assembled.changes).not.toEqual(
        expect.arrayContaining([
          {
            releases: { assemble1: "patch", assemble2: "patch" },
            summary: "This is a test.",
          },
        ]),
      );
      expect(assembled.releases).toMatchObject({
        assemble1: { type: "preminor" },
      });
      expect(assembled.releases).toMatchObject({
        assemble2: { type: "prerelease" },
      });
      expect(assembled).toMatchSnapshot();
    });

    it("with existing changes and a lower bump", function* () {
      const log = yield* logTest.useCapturedLogger();

      const assembled = yield* assemble({
        logger: logger.operations,
        files: [testTextOne, testTextTwo],
        preMode: { on: true, prevFiles: [testTextTwo.path] },
      });
      expect(assembled.changes).not.toEqual(
        expect.arrayContaining([
          {
            releases: { assemble1: "minor", assemble2: "patch" },
            summary: "This is a test.",
          },
        ]),
      );
      expect(assembled.releases).toMatchObject({
        assemble1: { type: "prerelease" },
      });
      expect(assembled.releases).toMatchObject({
        assemble2: { type: "prerelease" },
      });
      expect(assembled).toMatchSnapshot();
    });
  });

  describe("errors on bad change files", () => {
    const emptyChangefile = {
      path: ".changes/empty-file.md",
      extname: "",
      filename: "empty-file.md",
      content: `---
---
  
This doesn't bump much.
`,
    };

    it("throws on no changes", function* () {
      const log = yield* logTest.useCapturedLogger();

      expect.assertions(1);
      const e = yield* captureError(
        assemble({
          logger: logger.operations,
          files: [emptyChangefile],
        }),
      );
      expect(e.message).toMatch(
        ".changes/empty-file.md didn't have any packages bumped. Please add a package bump.",
      );
    });
  });

  describe("special bump types", () => {
    it("valid additional bump types", function* () {
      const log = yield* logTest.useCapturedLogger();

      const assembled = yield* assemble({
        logger: logger.operations,
        files: [
          testTextOne,
          testTextTwo,
          testTextThree,
          testTextFour,
          testTextSpecialOne,
        ],
        config: configSpecial,
      });
      expect(assembled).toMatchSnapshot();
    });

    it("invalid bump types", function* () {
      const log = yield* logTest.useCapturedLogger();

      expect.assertions(1);
      const e = yield* captureError(
        assemble({
          logger: logger.operations,
          files: [
            testTextOne,
            testTextTwo,
            testTextThree,
            testTextFour,
            testTextSpecialOne,
          ],
          config,
        }),
      );
      expect(e.message).toMatch(
        "housekeeping specified for assemble1 is invalid.\n" +
          "Try one of the following: major, minor, patch.\n",
      );
    });

    it("one each valid and invalid", function* () {
      const log = yield* logTest.useCapturedLogger();

      expect.assertions(1);
      const e = yield* captureError(
        assemble({
          logger: logger.operations,
          files: [testTextSpecialTwo],
          config: configSpecial,
        }),
      );
      expect(e.message).toMatch(
        "explosions specified for @namespaced/assemble2 is invalid.\n" +
          "Try one of the following: major, minor, patch, housekeeping, workflows.\n",
      );
    });

    it("handles an only noop", function* () {
      const log = yield* logTest.useCapturedLogger();

      const assembled = yield* assemble({
        logger: logger.operations,
        files: [testTextSpecialOne],
        config: configSpecial,
      });
      expect(assembled).toMatchSnapshot();
    });
  });
});

describe("change file line endings", () => {
  for (const newline of ["\n", "\r\n"]) {
    it(`parses ${JSON.stringify(newline)} change files`, function* () {
      const plan = yield* assemble({
        logger,
        files: [
          {
            ...filePart("line-endings.md"),
            content: [
              "---",
              '"assemble1": patch',
              "---",
              "",
              "First paragraph.",
              "",
              "Second paragraph.",
            ].join(newline),
          },
        ],
      });
      expect(plan.changes[0].releases).toEqual({ assemble1: "patch" });
      expect(plan.changes[0].summary).toBe(
        ["First paragraph.", "", "Second paragraph."].join(newline),
      );
    });
  }
});
