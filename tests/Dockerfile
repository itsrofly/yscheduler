FROM node:22.19.0-alpine

WORKDIR /usr/src/app

RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
COPY tsconfig.json tsconfig.json
COPY packages/sdk/js/package.json packages/sdk/js/package.json
COPY packages/sdk/js/tsconfig.json packages/sdk/js/tsconfig.json
COPY packages/sdk/js/src packages/sdk/js/src
COPY tests/package.json tests/package.json
COPY tests/tsconfig.json tests/tsconfig.json
COPY tests/jest.config.cjs tests/jest.config.cjs
COPY tests/src tests/src

RUN yarn install

WORKDIR /usr/src/app/tests

CMD ["yarn", "workspace", "@yscheduler/testing", "test", "--runInBand"]