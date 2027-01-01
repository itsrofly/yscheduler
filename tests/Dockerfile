FROM node:22.19.0-alpine

WORKDIR /usr/src/app

RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
COPY tsconfig.json tsconfig.json
COPY packages/js/package.json packages/js/package.json
COPY packages/js/tsconfig.json packages/js/tsconfig.json
COPY packages/js/src packages/js/src
COPY tests/package.json tests/package.json
COPY tests/tsconfig.json tests/tsconfig.json
COPY tests/jest.config.cjs tests/jest.config.cjs
COPY tests/src tests/src

RUN yarn install

CMD ["yarn", "run",  "test", "--runInBand"]