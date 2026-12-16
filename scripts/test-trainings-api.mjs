import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createTraining,
  formatValidationErrors,
  mapBackendTrainingToCanvas,
  updateTrainingOverview,
} from '../src/api/trainings.ts';
import { generateTabDraft, sendDesignerCopilotTurn } from '../src/api/tabs.ts';
import {
  buildOverviewContext,
  clearWorkspaceOverview,
  getWorkspaceOverview,
  mergeOverviewIntoCanvas,
  rememberWorkspaceOverview,
  resolveOverviewContext,
} from '../src/workspace/overview.ts';

const realFetch = globalThis.fetch;

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

const BASIC_CREATE_PAYLOAD = {
  title: 'Local Title',
  rationale: 'Why this training exists',
  executive_summary: 'Summary',
  scope: 'Local Scope',
  professional_background: 'Background',
  delivery_method: 'BLENDED',
  duration: 4,
  duration_type: 'WEEKS',
  attendance_requirement_percentage: 80,
  assessment_result_percentage: 70,
  objectives: ['Local objective'],
  learner_level: 'Intermediate',
  certifications: 'None',
  licenses: 'None',
};

const OVERVIEW = {
  training_tags: ['Local Tag'],
  country: 'Local Country',
  region: 'Local Region',
  zone: 'Local Zone',
  start_date: '2030-01-01',
  end_date: '2030-02-01',
  training_type: 'Local Type',
  total_participants: 99,
  gender_percentages: [
    { gender: 'MALE', percentage: 40 },
    { gender: 'FEMALE', percentage: 60 },
  ],
  age_groups: ['Local Age'],
  economic_backgrounds: ['Local Economic'],
  academic_qualifications: ['Local Academic'],
  training_purposes: ['Local Purpose'],
  certificate_description: 'Local Certificate',
};

const CANVAS = {
  training: {
    id: 'training-1',
    title: 'Digital Literacy Essentials',
    rationale: 'Close the digital skills gap',
    executiveSummary: 'A practical digital literacy program',
    deliveryMethod: 'BLENDED',
    duration: 4,
    durationType: 'WEEKS',
    totalParticipants: 30,
    startDate: '2026-07-15',
    endDate: '2026-09-15',
    trainingTags: [{ id: 'tag-1', name: 'Digital Literacy' }],
    zones: [
      {
        id: 'zone-1',
        name: 'Bole Sub City',
        region: {
          id: 'region-1',
          name: 'Addis Ababa City Administration',
          country: { id: 'country-1', name: 'Ethiopia' },
        },
      },
    ],
    trainingType: { id: 'type-1', name: 'Short Term Training' },
    genderPercentages: [
      { gender: 'MALE', percentage: 50 },
      { gender: 'FEMALE', percentage: 50 },
    ],
    ageGroups: [{ id: 'age-1', name: '25-29 Years', range: '25-29' }],
    economicBackgrounds: [{ id: 'economic-1', name: 'None' }],
    academicQualifications: [{ id: 'academic-1', name: 'Bachelor’s Degree' }],
    trainingPurposes: [{ id: 'purpose-1', name: 'Skill Development' }],
    certificateDescription: 'Certificate of completion.',
  },
  trainingProfile: { scope: 'Applied digital skills' },
  modules: [],
  contents: [],
};

test.afterEach(() => {
  globalThis.fetch = realFetch;
  clearWorkspaceOverview('training-1');
  clearWorkspaceOverview('server-id');
});

test('formatValidationErrors renders field-level messages', () => {
  const message = formatValidationErrors(
    {
      message: 'Request validation failed.',
      errors: [
        { loc: ['body', 'total_participants'], msg: 'Input should be >= 0.' },
        { loc: ['body', 'start_date'], msg: 'Value error, Invalid date.' },
        { loc: ['body', 'total_participants'], msg: 'Input should be >= 0.' },
      ],
    },
    'fallback'
  );

  assert.equal(
    message,
    'total participants: Input should be >= 0.; start date: Invalid date.'
  );
});

test('createTraining sends all persisted Overview fields', async () => {
  let sentPayload;
  globalThis.fetch = async (url, init) => {
    sentPayload = JSON.parse(init.body);
    return jsonResponse({
      training_id: 'server-id',
      training: {
        id: 'server-id',
        title: 'Server Title',
        trainingProfile: { scope: 'Server Scope', objectives: [] },
        audienceProfile: {},
      },
    });
  };

  await createTraining({ ...BASIC_CREATE_PAYLOAD, ...OVERVIEW });

  for (const key of Object.keys(OVERVIEW)) {
    assert.deepEqual(sentPayload[key], OVERVIEW[key], `${key} must be sent`);
  }
  assert.equal(sentPayload.title, 'Local Title');
});

test('createTraining surface errors remain readable', async () => {
  globalThis.fetch = async () =>
    jsonResponse(
      {
        message: 'Request validation failed.',
        errors: [{ loc: ['body', 'title'], msg: 'Field required' }],
      },
      422
    );

  await assert.rejects(
    () => createTraining(BASIC_CREATE_PAYLOAD),
    /title: Field required/
  );
});

test('buildOverviewContext reads every Overview value from the shared canvas', () => {
  const context = buildOverviewContext(CANVAS);

  assert.equal(context.title, 'Digital Literacy Essentials');
  assert.equal(context.rationale, 'Close the digital skills gap');
  assert.equal(context.executive_summary, 'A practical digital literacy program');
  assert.equal(context.scope, 'Applied digital skills');
  assert.equal(context.delivery_method, 'BLENDED');
  assert.equal(context.duration, 4);
  assert.equal(context.duration_type, 'WEEKS');
  assert.deepEqual(context.training_tags, ['Digital Literacy']);
  assert.equal(context.country, 'Ethiopia');
  assert.equal(context.region, 'Addis Ababa City Administration');
  assert.equal(context.zone, 'Bole Sub City');
  assert.equal(context.start_date, '2026-07-15');
  assert.equal(context.end_date, '2026-09-15');
  assert.equal(context.training_type, 'Short Term Training');
  assert.equal(context.total_participants, 30);
  assert.deepEqual(context.gender_percentages, [
    { gender: 'MALE', percentage: 50 },
    { gender: 'FEMALE', percentage: 50 },
  ]);
  assert.deepEqual(context.age_groups, ['25-29 Years']);
  assert.deepEqual(context.economic_backgrounds, ['None']);
  assert.deepEqual(context.academic_qualifications, ['Bachelor’s Degree']);
  assert.deepEqual(context.training_purposes, ['Skill Development']);
  assert.equal(context.certificate_description, 'Certificate of completion.');
});

test('workspace Overview values survive navigation between workflow pages', () => {
  const context = buildOverviewContext(CANVAS);
  rememberWorkspaceOverview('training-1', context);

  // Navigating to another tab unmounts the component but not the shared
  // workspace store; resolving from a fresh detail payload still sees it.
  const reloaded = mapBackendTrainingToCanvas({
    id: 'training-1',
    title: 'Persisted title',
    trainingProfile: { scope: 'Persisted scope' },
  });

  const resolved = resolveOverviewContext('training-1', reloaded);
  assert.equal(resolved.title, 'Digital Literacy Essentials');
  assert.deepEqual(resolved.training_tags, ['Digital Literacy']);

  // Re-applying the workspace copy restores the Overview on the canvas too.
  const canvas = mergeOverviewIntoCanvas(reloaded, resolved);
  assert.equal(canvas.training.title, 'Digital Literacy Essentials');
  assert.equal(canvas.training.trainingTags[0].name, 'Digital Literacy');
  assert.equal(canvas.training.zones[0].region.country.name, 'Ethiopia');
  assert.equal(canvas.training.genderPercentages[1].percentage, 50);
  assert.equal(canvas.training.certificateDescription, 'Certificate of completion.');
  // The workspace Overview never touches Training Profile values: the
  // persisted profile wins, and on a fresh training it stays empty.
  assert.equal(canvas.trainingProfile.scope, 'Persisted scope');
});

test('createTraining maps persisted Overview values returned by the server', async () => {
  globalThis.fetch = async () =>
    jsonResponse({
      training_id: 'server-id',
      training: {
        id: 'server-id',
        title: 'Server Title',
        totalParticipants: 99,
        trainingTags: [{ id: 'tag-1', name: 'Local Tag' }],
        zones: [
          {
            id: 'zone-1',
            name: 'Local Zone',
            region: { id: 'region-1', name: 'Local Region', country: { id: 'country-1', name: 'Local Country' } },
          },
        ],
        trainingType: { id: 'type-1', name: 'Local Type' },
        genderPercentages: [
          { gender: 'MALE', percentage: 40 },
          { gender: 'FEMALE', percentage: 60 },
        ],
        trainingProfile: { scope: 'Server Scope', objectives: [] },
      },
    });

  const canvas = await createTraining({ ...BASIC_CREATE_PAYLOAD, ...OVERVIEW });

  assert.equal(canvas.training.id, 'server-id');
  assert.equal(canvas.training.zones[0].name, 'Local Zone');
  assert.equal(canvas.training.totalParticipants, 99);
  assert.equal(canvas.training.trainingType.name, 'Local Type');
  assert.deepEqual(canvas.training.genderPercentages, [
    { gender: 'MALE', percentage: 40 },
    { gender: 'FEMALE', percentage: 60 },
  ]);
});

test('updateTrainingOverview sends a PATCH and maps the saved Overview', async () => {
  let sentUrl;
  let sentMethod;
  let sentPayload;
  globalThis.fetch = async (url, init) => {
    sentUrl = url;
    sentMethod = init.method;
    sentPayload = JSON.parse(init.body);
    return jsonResponse({
      status: 'success',
      training_id: 'training-1',
      training: {
        id: 'training-1',
        title: 'Training',
        totalParticipants: 55,
        trainingTags: [{ id: 'tag-1', name: 'Updated Tag' }],
        trainingProfile: { scope: 'Scope', objectives: [] },
      },
    });
  };

  const canvas = await updateTrainingOverview('training-1', {
    total_participants: 55,
    training_tags: ['Updated Tag'],
  });

  assert.match(sentUrl, /\/v1\/trainings\/training-1$/);
  assert.equal(sentMethod, 'PATCH');
  assert.deepEqual(sentPayload, {
    total_participants: 55,
    training_tags: ['Updated Tag'],
  });
  assert.equal(canvas.training.totalParticipants, 55);
  assert.equal(canvas.training.trainingTags[0].name, 'Updated Tag');
});

test('generateTabDraft sends Overview context with the generation request', async () => {
  let sentPayload;
  globalThis.fetch = async (url, init) => {
    sentPayload = JSON.parse(init.body);
    return jsonResponse({ status: 'success', tab: 'module', data: { modules: [] } });
  };

  await generateTabDraft('module', 'training-1', undefined, {
    training_tags: ['Digital Literacy'],
    age_groups: ['25-29 Years'],
    training_purposes: ['Skill Development'],
  });

  assert.equal(sentPayload.training_id, 'training-1');
  assert.deepEqual(sentPayload.overview_context, {
    training_tags: ['Digital Literacy'],
    age_groups: ['25-29 Years'],
    training_purposes: ['Skill Development'],
  });
});

test('generateTabDraft omits Overview context when none is available', async () => {
  let sentPayload;
  globalThis.fetch = async (url, init) => {
    sentPayload = JSON.parse(init.body);
    return jsonResponse({ status: 'success', tab: 'module', data: { modules: [] } });
  };

  await generateTabDraft('module', 'training-1');

  assert.equal(Object.hasOwn(sentPayload, 'overview_context'), false);
});

test('sendDesignerCopilotTurn forwards Overview context', async () => {
  let sentPayload;
  globalThis.fetch = async (url, init) => {
    sentPayload = JSON.parse(init.body);
    return jsonResponse({ status: 'success', response_type: 'CHAT', message: 'ok' });
  };

  await sendDesignerCopilotTurn({
    training_id: 'training-1',
    tab: 'module',
    user_message: 'Build modules',
    overview_context: { country: 'Ethiopia', total_participants: 30 },
  });

  assert.deepEqual(sentPayload.overview_context, {
    country: 'Ethiopia',
    total_participants: 30,
  });
});

test('workspace store can be queried directly', () => {
  rememberWorkspaceOverview('training-1', { country: 'Ethiopia' });
  assert.deepEqual(getWorkspaceOverview('training-1'), { country: 'Ethiopia' });
  clearWorkspaceOverview('training-1');
  assert.equal(getWorkspaceOverview('training-1'), undefined);
});

test('mapBackendTrainingToCanvas tolerates legacy records without Overview data', () => {
  const canvas = mapBackendTrainingToCanvas({
    id: 'legacy-1',
    title: 'Legacy Training',
  });

  assert.deepEqual(canvas.training.trainingTags, []);
  assert.equal(canvas.training.zones, undefined);
  assert.equal(canvas.training.startDate, '');
  assert.equal(canvas.training.endDate, '');
  assert.equal(canvas.training.trainingType, undefined);
  assert.equal(canvas.training.totalParticipants, 0);
  assert.deepEqual(canvas.training.genderPercentages, []);
  assert.deepEqual(canvas.training.ageGroups, []);
  assert.deepEqual(canvas.training.economicBackgrounds, []);
  assert.deepEqual(canvas.training.academicQualifications, []);
  assert.deepEqual(canvas.training.trainingPurposes, []);
  assert.equal(canvas.training.certificateDescription, '');
});
