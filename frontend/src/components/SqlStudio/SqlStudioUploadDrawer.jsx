import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { FileArrowUpIcon } from '@phosphor-icons/react/dist/csr/FileArrowUp';
import { Badge, Button, Checkbox, Disclosure, Drawer, Notice, SelectField, TextField } from '../ui';
import { apiErrorMessage, sqlStudioApi } from '../../services/sqlStudioApi';
import { caseCounts, idOf, problemsOf, readUpload } from './uploadModel';
/** How an upload of one question stands: a badge with a word and a tone */
const STATES = {
  waiting: { label: 'Ready', tone: 'neutral' },
  blocked: { label: 'Cannot publish', tone: 'warning' },
  generating: { label: 'Generating', tone: 'info' },
  generated: { label: 'Outputs ready', tone: 'info' },
  publishing: { label: 'Publishing', tone: 'info' },
  added: { label: 'Published', tone: 'success' },
  replaced: { label: 'New version', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
};
/** The expected rows of one testcase as a small table */
function ExpectedTable({ id, visible, expected }) {
  return (
    <div className="pa-upload__expected">
      <p className="pa-upload__where">
        {id} · {visible ? 'visible to students' : 'hidden'} · {expected.rows.length} {expected.rows.length === 1 ? 'row' : 'rows'}
      </p>
      <div className="ui-table-wrap">
        <table className="ui-table">
          <caption className="ui-sr">Expected output of {id}</caption>
          <thead>
            <tr>
              {expected.columns.map((column, index) => (
                <th key={`${column}-${index}`} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {expected.rows.length === 0 ? (
              <tr>
                <td colSpan={Math.max(1, expected.columns.length)}>No rows</td>
              </tr>
            ) : (
              expected.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((value, cellIndex) => (
                    <td key={cellIndex}>{value === null ? 'NULL' : String(value)}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
/**
 * The drawer that adds questions to SQLStudio. The admin pastes the JSON of a question (or a list of
 * them) or picks a .json file, sees each question and what is missing from it, can press "Generate
 * outputs" to run the solution against every seed and read the expected rows before publishing, and then
 * publishes. Each question goes to S3 after the server has checked it and run the solution; a question
 * that already exists is published again, as its next version, only when "Publish again as a new
 * version" is ticked.
 *
 * The format of the JSON is described in uploadModel.js.
 *
 *   open, onClose
 *   onUploaded()   called once publishing is done, to read the list again
 */
export default function SqlStudioUploadDrawer({ open, onClose, onUploaded }) {
  const pickerRef = useRef(null);
  const [raw, setRaw] = useState('');
  const [topics, setTopics] = useState([]);
  const [fallbackTopic, setFallbackTopic] = useState('');
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState({}); // key -> { state, issues, preview }
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    if (!open || topics.length > 0) return;
    sqlStudioApi
      .list()
      .then((data) => setTopics(data.topics || []))
      .catch(() => {});
  }, [open, topics.length]);
  const reading = useMemo(() => (raw.trim() ? readUpload(raw) : { questions: [] }), [raw]);
  const topicIds = useMemo(() => topics.map((topic) => topic.id), [topics]);
  const items = useMemo(
    () =>
      (reading.questions || []).map(({ key, question }) => ({
        key,
        question,
        id: idOf(question),
        topic: question.topic || fallbackTopic,
        problems: problemsOf(question, topicIds, fallbackTopic),
      })),
    [reading, topicIds, fallbackTopic]
  );
  const needsTopic = items.some((item) => !item.question.topic);
  const reset = () => {
    setRaw('');
    setFallbackTopic('');
    setReplace(false);
    setOutcome({});
    setFinished(false);
  };
  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };
  const pick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setRaw(await file.text());
    setOutcome({});
    setFinished(false);
  };
  const setState = (key, patch) => setOutcome((current) => ({ ...current, [key]: { ...current[key], ...patch } }));
  const generate = async (item) => {
    setState(item.key, { state: 'generating', issues: [] });
    try {
      const preview = await sqlStudioApi.preview({ ...item.question, topic: item.topic });
      setState(item.key, { state: 'generated', preview: preview.testcases });
    } catch (error) {
      setState(item.key, { state: 'failed', issues: [apiErrorMessage(error, 'The outputs could not be generated')] });
    }
  };
  const sendable = items.filter((item) => item.problems.length === 0 && !['added', 'replaced'].includes(outcome[item.key]?.state));
  const publish = async () => {
    setBusy(true);
    let done = 0;
    for (const item of sendable) {
      setState(item.key, { state: 'publishing', issues: [] });
      try {
        const result = await sqlStudioApi.publish({ ...item.question, topic: item.topic }, { replace });
        done += 1;
        setState(item.key, { state: result.replaced ? 'replaced' : 'added' });
      } catch (error) {
        setState(item.key, { state: 'failed', issues: [apiErrorMessage(error, 'The question could not be published')] });
      }
    }
    setBusy(false);
    setFinished(true);
    if (done > 0) {
      toast.success(done === 1 ? 'One question was published to SQLStudio' : `${done} questions were published to SQLStudio`);
      onUploaded();
    }
  };
  const stateOf = (item) => outcome[item.key]?.state || (item.problems.length > 0 ? 'blocked' : 'waiting');
  return (
    <Drawer
      open={open}
      onClose={close}
      tone="accent"
      width="lg"
      busy={busy}
      title="Upload questions"
      description="Paste the JSON of a question, or pick a file. Generate the outputs to check the expected rows, then publish."
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={busy}>
            {finished ? 'Close' : 'Cancel'}
          </Button>
          <Button variant="primary" onClick={publish} loading={busy} disabled={sendable.length === 0}>
            {sendable.length === 1 ? 'Publish 1 question' : `Publish ${sendable.length} questions`}
          </Button>
        </>
      }
    >
      <div className="pa-upload">
        {/* The file picker is a native input, kept off screen so the button below styles it */}
        <input ref={pickerRef} className="pa-upload__picker" type="file" accept=".json,application/json" onChange={pick} tabIndex={-1} aria-hidden="true" />
        <div className="pa-upload__picks">
          <Button variant="secondary" startIcon={<FileArrowUpIcon size={18} weight="regular" aria-hidden="true" />} onClick={() => pickerRef.current?.click()} disabled={busy}>
            Pick a JSON file
          </Button>
        </div>
        <TextField
          className="pa-upload__json"
          label="Question JSON"
          multiline
          rows={8}
          spellCheck={false}
          value={raw}
          onChange={(event) => {
            setRaw(event.target.value);
            setOutcome({});
            setFinished(false);
          }}
          error={reading.error}
          disabled={busy}
        />
        {needsTopic && topics.length > 0 ? (
          <SelectField className="pa-upload__topic" label="Topic for questions without one" value={fallbackTopic} onChange={(event) => setFallbackTopic(event.target.value)} disabled={busy}>
            <option value="">Choose a topic</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </SelectField>
        ) : null}
        {items.length > 0 ? (
          <>
            <Checkbox label="Publish again as a new version when the question already exists" checked={replace} onChange={(event) => setReplace(event.target.checked)} disabled={busy} />
            <ul className="pa-upload__list" aria-label="Questions to publish">
              {items.map((item) => {
                const state = stateOf(item);
                const view = STATES[state];
                const issues = state === 'blocked' ? item.problems : outcome[item.key]?.issues || [];
                const counts = caseCounts(item.question);
                const preview = outcome[item.key]?.preview;
                return (
                  <li key={item.key} className="pa-upload__item">
                    <p className="pa-upload__name">{item.question.title || item.id || 'Untitled question'}</p>
                    <p className="pa-upload__where">
                      {item.id || 'no id'} · {topics.find((topic) => topic.id === item.topic)?.name || item.topic || 'no topic'} · {item.question.difficultyLevel || 'medium'} · {counts.visible} visible, {counts.hidden} hidden
                    </p>
                    <Badge className="pa-upload__badge" tone={view.tone}>
                      {view.label}
                    </Badge>
                    {issues.length > 0 ? (
                      <ul className="pa-upload__issues">
                        {issues.map((issue) => (
                          <li key={issue}>{issue}</li>
                        ))}
                      </ul>
                    ) : null}
                    {item.problems.length === 0 && !['added', 'replaced'].includes(state) ? (
                      <div className="pa-upload__actions">
                        <Button variant="ghost" size="sm" onClick={() => generate(item)} loading={state === 'generating'} disabled={busy}>
                          Generate outputs
                        </Button>
                      </div>
                    ) : null}
                    {preview ? (
                      <div className="pa-upload__preview">
                        <Disclosure variant="plain" level={4} title="Expected output" description={`${preview.length} ${preview.length === 1 ? 'testcase' : 'testcases'}, from the solution`}>
                          {preview.map((testcase) => (
                            <ExpectedTable key={testcase.id} id={testcase.id} visible={testcase.visible} expected={testcase.expected || { columns: [], rows: [] }} />
                          ))}
                        </Disclosure>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <Notice tone="info" title="The format">
            A question has a title, a description, a topic, a difficulty, a schema, a solution and testcases, each with its own seed SQL. The expected output is never typed in: it comes from running the solution.
          </Notice>
        )}
      </div>
    </Drawer>
  );
}
