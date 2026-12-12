# Contributing Guidelines

## 1. Development workflow

All development work should eventually be merged into the `main` branch through pull requests. A typical flow looks like this:

1. **Create a GitHub Issue** describing the task you want to implement.
2. **Create a feature branch** off the latest `main`.
3. Make your changes.
4. Commit using **Conventional Commits**.
5. Push the branch and open a pull request against `main`.
6. Have the PR reviewed and squash‑merged.
7. Release Please will analyze the final squash commit on `main` and update the release PR.

Branches should be short‑lived and focus on a single logical issue.

## 2. Branch naming convention

All development branches must be tied to an existing GitHub Issue. Use the following format:

```
<type>/<issue-number>-<short-description>
```

| Prefix      | Purpose                           |
| ----------- | --------------------------------- |
| `feat/`     | New features                      |
| `fix/`      | Bug fixes                         |
| `perf/`     | Performance improvements          |
| `refactor/` | Code restructuring                |
| `style/`    | Formatting changes                |
| `test/`     | Test‑related changes              |
| `build/`    | Build system and dependencies     |
| `ci/`       | CI/CD configuration               |
| `docs/`     | Documentation                     |
| `chore/`    | General maintenance and utilities |

Examples:

```
feat/12-user-authentication
fix/18-login-validation
perf/22-database-queries
refactor/24-api-structure
style/26-formatting
```

## 3. Conventional Commits

All commits must follow the format:

```
<type>(optional‑scope): <description>
```

| Type       | Description                                                     | Release impact |
| ---------- | --------------------------------------------------------------- | -------------- |
| `feat`     | Adds a new feature                                              | **MINOR**      |
| `fix`      | Fixes a bug                                                     | **PATCH**      |
| `perf`     | Improves performance                                            | **PATCH**      |
| `refactor` | Changes code structure without adding a feature or fixing a bug | **NONE**       |
| `style`    | Formatting or whitespace changes                                | **NONE**       |
| `test`     | Adds or updates tests                                           | **NONE**       |
| `build`    | Changes the build system or external dependencies               | **NONE**       |
| `ci`       | CI/CD configuration                                             | **NONE**       |
| `docs`     | Documentation changes                                           | **NONE**       |
| `chore`    | General maintenance, scripts, or repository configuration       | **NONE**       |

**Breaking changes** are indicated with `!` after the type, e.g. `feat(api)!:` and must include a `BREAKING CHANGE:` paragraph in the commit body.

## 4. Semantic Versioning

We follow **MAJOR.MINOR.PATCH**.

- `MAJOR`: backward‑incompatible changes.
- `MINOR`: backward‑compatible features.
- `PATCH`: backward‑compatible fixes or performance improvements.

During early development we use `0.x.x`. The first stable release will be `1.0.0`.

## 5. GitHub Issues

Every branch must be associated with an open GitHub Issue that contains:

- **Type** (Feature, Bug Fix, etc.)
- **Objective**
- **Requirements**
- **Acceptance Criteria**
- Optional **Additional Context**

The issue template is defined in `.github/ISSUE_TEMPLATE/task.yml`.

## 6. Pull Requests

Pull requests should target `main`, reference the corresponding issue, and follow the pull request template in `.github/pull_request_template.md`. PR titles must follow Conventional Commits using the types documented above; optional scopes and breaking-change `!` markers are supported.

The **PR Validation** workflow runs for pull requests targeting `main` when they are opened, edited, updated with new commits, or reopened. It checks the title, development branch format (`<type>/<issue-number>-<short-description>`), a matching closing issue reference (`Closes #N`, `Fixes #N`, or `Resolves #N`), and the Summary, Related Issue, Changes, Testing, and Checklist headings in the description. If validation fails, update the title or source branch, use a closing keyword for the existing related issue, or restore any missing template headings. The heading check does not inspect section content or recognize renamed headings. The Testing section is not evaluated, and checklist items do not need to be checked.

Release Please uses the `release-please--branches--main` source branch. Its PR skips development branch, issue-reference, and template-heading checks, but its title is still validated.

## 7. Squash merging

We enable **Squash & Merge** for all development PRs. The final squash commit on `main` must follow Conventional Commits and represent the cumulative work of the PR.

## 8. Release Please

For each application configured for Docker publishing, a Release Please release builds that app's Dockerfile from its release tag and pushes `ghcr.io/<owner>/<repository>/<app>:<version>` and `ghcr.io/<owner>/<repository>/<app>:latest` to GitHub Container Registry.

## 9. Development principles

- Every development task must have an associated GitHub Issue.
- Branch names must include the issue number.
- Use Conventional Commits for all commits.
- Prefer specific commit types over `chore`.
- Use pull requests for merging into `main`.
- Squash‑merge development PRs.
- Ensure the final squash commit follows Conventional Commits.
- Let Release Please manage release preparation.
- Do not mark a commit as breaking unless it truly is.

## 10. GitHub Discussions

GitHub Discussions is the place for community questions, general conversations, ideas, and help.

Use Discussions for:

- **Q&A:** Ask questions about using or understanding the project.
- **Ideas:** Suggest improvements or discuss potential features before creating an issue.
- **General:** General project-related conversations.
- **Show and Tell:** Share projects, integrations, or interesting ways of using the project.

### Discussions vs. Issues

Use the appropriate space depending on the purpose:

| GitHub Discussions                | GitHub Issues                     |
| --------------------------------- | --------------------------------- |
| Questions and answers             | Tasks and feature requests        |
| General conversations             | Bug reports                       |
| Early-stage ideas                 | Planned improvements              |
| Community support                 | Actionable development work       |
| Sharing projects and integrations | Refactoring and maintenance tasks |

If a discussion results in an actionable development task, create a GitHub Issue describing the objective, requirements, and acceptance criteria.

Do not use GitHub Discussions to track development tasks or replace the issue and pull request workflow.

---

Happy coding!
