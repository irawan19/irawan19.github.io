# Irawan | Portfolio

The portfolio of **Irawan Agung Nugroho**, Senior Engineer, as a small 3D city in the browser. Visitors walk an avatar between six buildings and open the profile, career, skills, projects, education and contact information. Everything can also be opened directly, without walking, and there is a full text version.

Live: https://irawan19.github.io

## Run it

```bash
npm ci
npm run dev      # local development
npm test         # content, collision and route tests
npm run build    # type check and production build into the repository root
npm run preview  # serve the finished build locally
```

Node 20.19 or newer. No backend, database or account is needed.

## Deploy

GitHub Pages serves the root of `main`. `npm run build` writes the finished site there (`index.html`, `assets/` and a few small files), so a deploy is:

```bash
npm run build
git add -A && git commit -m "Update site" && git push
```

Edit files in `app/`, never the generated ones in the root.

## Edit the content

All professional content is in `app/src/data`. The 3D world, the panels, the text version, the structured data and the static summary all read from there.

| File | Content |
|---|---|
| `profile.ts` | Name, title, summary, specializations, strengths |
| `experience.ts` | Employment. The years on the Career Tower come from here |
| `skills.ts` | Skill groups. Project counts are calculated from the catalog |
| `projects.ts` | Project catalog, categories, and the five featured display stations |
| `education.ts`, `certifications.ts` | Qualifications |
| `contacts.ts`, `services.ts` | Links and services |

**Add a real screenshot:** put the image in `app/public/assets/img/projects/` and list its path in the project's `screenshots`. It replaces the drawn illustration.

**Replace the CV:** overwrite `app/public/assets/file/irawanagungnugroho.pdf`.

Differences between the old website and the PDF CV are listed in [docs/CONTENT-REVIEW.md](docs/CONTENT-REVIEW.md).

## How it is organised

```
app/src/
  app/          start-up, hash links (/#/career, /#/projects/smartkantin), error fallback
  data/         all professional content, typed
  i18n/         interface text in English and Indonesian
  stores/       shared state (Zustand)
  game/
    world/        layout, collision, terrain height, route finding
    build/        geometry kit, materials, painted textures
    buildings/    one file per building
    environment/  terrain, sea, sky, trees, props, fountain
    character/    avatar movement and animation
    camera/       third-person camera
    audio/        music, ambience and effects
  ui/           start screen, HUD, panels, minimap, onboarding, text version
tools/          generator for the avatar model
```

`game/world/layout.ts` is the only place where positions are defined. Rendering, collision, routes and the minimap all use it.

## The avatar

`tools/bake_avatar.py` textures the sculpt in `tools/avatar/` and `tools/build_character.py` rigs and animates it into `app/public/assets/models/irawan.glb`: an original chibi engineer with goggles, headset and a black tech jacket. The commands are at the top of the second file.

## Technology

React, TypeScript, Vite, Three.js, React Three Fiber, drei, Zustand, postprocessing. Buildings, terrain, textures and sound effects are generated in code; see Credits for the avatar and music.

## Credits

- Avatar sculpt: generated from an original concept image with [TripoSG](https://github.com/VAST-AI-Research/TripoSG) (MIT), then cleaned, textured, rigged and animated by the scripts in `tools/`.
- Music: "Chill lofi inspired" by omfgdude, loop edit by qubodup, [CC0 on OpenGameArt](https://opengameart.org/content/chill-lofi-inspired-loop-edit).
