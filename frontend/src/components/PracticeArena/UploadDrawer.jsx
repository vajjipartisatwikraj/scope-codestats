import React, { useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { FolderOpenIcon } from '@phosphor-icons/react/dist/csr/FolderOpen';
import { Badge, Button, Checkbox, Drawer, Notice, TextField } from '../ui';
import { apiErrorMessage, practiceArenaApi } from '../../services/practiceArenaApi';
import { blockerOf, groupProblems, topicFor } from './uploadModel';

/** How an upload of one problem stands: a badge with a word and a tone */
const STATES = {
  waiting: { label: 'Ready', tone: 'neutral' },
  blocked: { label: 'Cannot upload', tone: 'warning' },
  uploading: { label: 'Uploading', tone: 'info' },
  added: { label: 'Added', tone: 'success' },
  replaced: { label: 'Replaced', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
};

/**
 * The drawer that adds problems to the practice arena: the admin picks a folder (a topic folder, the
 * whole `problems` folder of the export, or one problem folder), sees each problem it holds and what is
 * wrong with it, and uploads them one by one. Each goes to S3 after the server has checked it (the six
 * files, the numbers in meta.json against the input and output files, the languages). A problem
 * that already exists is replaced only when "Replace problems that already exist" is ticked.
 *
 *   open, onClose
 *   onUploaded()   called once the uploads finish, to read the list again
 */
export default function UploadDrawer({ open, onClose, onUploaded }) {
  const pickerRef = useRef(null);
  const [problems, setProblems] = useState([]);
  const [topic, setTopic] = useState('');
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState({}); // key -> { state, issues }
  const [finished, setFinished] = useState(false);

  const reset = () => {
    setProblems([]);
    setTopic('');
    setReplace(false);
    setOutcome({});
    setFinished(false);
  };

  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const pick = (event) => {
    const chosen = groupProblems([...(event.target.files || [])]);
    event.target.value = '';
    setProblems(chosen);
    setOutcome({});
    setFinished(false);
    if (chosen.length === 0) toast.error('That folder has no problem files. Pick a folder that holds problem.json, meta.json and the four test files.');
  };

  const needsTopic = problems.some((problem) => !problem.topic && problem.missing.length === 0);
  const sendable = useMemo(() => problems.filter((problem) => !blockerOf(problem, topic) && !['added', 'replaced'].includes(outcome[problem.key]?.state)), [problems, topic, outcome]);

  const upload = async () => {
    setBusy(true);
    let added = 0;
    for (const problem of sendable) {
      setOutcome((current) => ({ ...current, [problem.key]: { state: 'uploading' } }));
      try {
        const result = await practiceArenaApi.upload({ id: problem.id, topic: topicFor(problem, topic), replace, files: problem.files });
        added += 1;
        setOutcome((current) => ({ ...current, [problem.key]: { state: result.replaced ? 'replaced' : 'added' } }));
      } catch (error) {
        const issues = error.response?.data?.problems || [apiErrorMessage(error, 'The upload failed')];
        setOutcome((current) => ({ ...current, [problem.key]: { state: 'failed', issues } }));
      }
    }
    setBusy(false);
    setFinished(true);
    if (added > 0) {
      toast.success(added === 1 ? 'One problem was added to the practice arena' : `${added} problems were added to the practice arena`);
      onUploaded();
    }
  };

  const stateOf = (problem) => {
    const blocker = blockerOf(problem, topic);
    const known = outcome[problem.key];
    if (known) return known.state;
    return blocker ? 'blocked' : 'waiting';
  };

  return (
    <Drawer
      open={open}
      onClose={close}
      tone="accent"
      width="lg"
      busy={busy}
      title="Upload problems"
      description="Pick a folder of problems in the export layout. They go straight to the practice arena's storage."
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={busy}>
            {finished ? 'Close' : 'Cancel'}
          </Button>
          <Button variant="primary" onClick={upload} loading={busy} disabled={sendable.length === 0}>
            {sendable.length === 1 ? 'Upload 1 problem' : `Upload ${sendable.length} problems`}
          </Button>
        </>
      }
    >
      <div className="pa-upload">
        {/* The folder picker is a native input, kept off screen so the button below styles it */}
        <input ref={pickerRef} className="pa-upload__picker" type="file" webkitdirectory="" directory="" multiple onChange={pick} tabIndex={-1} aria-hidden="true" />
        <div className="pa-upload__picks">
          <Button variant="secondary" startIcon={<FolderOpenIcon size={18} weight="regular" aria-hidden="true" />} onClick={() => pickerRef.current?.click()} disabled={busy}>
            {problems.length > 0 ? 'Pick another folder' : 'Pick a folder'}
          </Button>
        </div>

        {needsTopic ? (
          <TextField
            className="pa-upload__topic"
            label="Topic folder"
            hint="Some problems were picked without their topic. Type the topic folder they go in, for example sorting-and-searching."
            value={topic}
            onChange={(event) => setTopic(event.target.value.toLowerCase())}
            disabled={busy}
          />
        ) : null}

        {problems.length > 0 ? (
          <>
            <Checkbox label="Replace problems that already exist" checked={replace} onChange={(event) => setReplace(event.target.checked)} disabled={busy} />
            <ul className="pa-upload__list" aria-label="Problems to upload">
              {problems.map((problem) => {
                const state = stateOf(problem);
                const view = STATES[state];
                const blocker = blockerOf(problem, topic);
                const issues = outcome[problem.key]?.issues || [];
                return (
                  <li key={problem.key} className="pa-upload__item">
                    <p className="pa-upload__name">{problem.id}</p>
                    <p className="pa-upload__where">{topicFor(problem, topic) ? `Topic: ${topicFor(problem, topic)}` : 'No topic yet'}{state === 'blocked' && blocker ? ` · ${blocker}` : ''}</p>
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
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <Notice tone="info" title="The format">
            Each problem is a folder named after it, inside its topic folder: problem.json, meta.json, visible-input.txt, visible-output.txt, hidden-input.txt and hidden-output.txt. The hidden files stay private to the server.
          </Notice>
        )}
      </div>
    </Drawer>
  );
}
