import { html, css, LitElement } from 'lit';
import { property } from 'lit/decorators.js';
import { Task } from '@lit/task';
import { CredentialManager, XRPC } from '@atcute/client';
import {
  AtprotoWebDidDocumentResolver,
  CompositeDidDocumentResolver,
  PlcDidDocumentResolver,
  XrpcHandleResolver,
} from '@atcute/identity-resolver';
import {
  AtprotoDid,
  getPdsEndpoint,
  isAtprotoDid,
  isHandle,
} from '@atcute/identity';

const didDocumentResolver = new CompositeDidDocumentResolver({
  methods: {
    plc: new PlcDidDocumentResolver(),
    web: new AtprotoWebDidDocumentResolver(),
  },
});

const handleResolver = new XrpcHandleResolver({
  serviceUrl: 'https://public.api.bsky.app',
});

/** Incomplete */
type HiveBook = {
  title: string;
  stars: number;
  status:
    | 'buzz.bookhive.defs#finished'
    | 'buzz.bookhive.defs#reading'
    | 'buzz.bookhive.defs#wantToRead'
    | 'buzz.bookhive.defs#abandoned'
    | 'buzz.bookhive.defs#owned';
  cover: { ref: { $link: string } };
};

export class BookhiveTimeline extends LitElement {
  static collection = 'buzz.bookhive.book';

  static styles = css`
    :host {
      padding: 1rem;
      color: var(--bookhive-timeline-text-color, #000);

      ul {
        margin: 0;
        padding: 0;
        display: grid;
        grid-auto-flow: column;
        grid-auto-row: 1fr;
        // grid-template-rows: 1fr auto;
        gap: 1rem;
        overflow-x: auto;

        li {
          display: grid;
          // grid-template-columns: subgrid;
          // grid-auto-flow: row;

          img {
            max-width: 100%;
          }
        }
      }
    }
  `;

  @property({ type: String }) did = 'did:plc:fz3jhfpk2lhdh2mtiknp3e2d';

  @property({ type: Number }) limit = 5;

  @property({ type: Boolean }) displayFinished = true;

  @property({ type: Boolean }) displayReading = true;

  @property({ type: Boolean }) displayWantToRead = false;

  @property({ type: Boolean }) displayAbandoned = false;

  @property({ type: Boolean }) displayOwned = false;

  rpc: XRPC | null = null;

  pds: string | null = null;

  cursor: string | undefined = undefined;

  fetchRecords = async () => {
    if (!this.did.startsWith('did:')) {
      this.did = await resolveHandle(this.did);
    }
    if (!this.pds) {
      this.pds = (await resolvePDS(this.did as any)) ?? null;
    }
    if (!this.rpc) {
      this.rpc = new XRPC({
        handler: new CredentialManager({ service: this.pds! }),
      });
    }
    const res = await this.rpc!.get('com.atproto.repo.listRecords', {
      params: {
        repo: this.did,
        collection: BookhiveTimeline.collection,
        limit: this.limit,
        cursor: this.cursor,
      },
    });
    const acc = res.data.records.filter(({ value: _book }) => {
      const book = _book as HiveBook;

      switch (book.status) {
        case 'buzz.bookhive.defs#finished':
          return this.displayFinished;
        case 'buzz.bookhive.defs#reading':
          return this.displayReading;
        case 'buzz.bookhive.defs#wantToRead':
          return this.displayWantToRead;
        case 'buzz.bookhive.defs#abandoned':
          return this.displayAbandoned;
        case 'buzz.bookhive.defs#owned':
          return this.displayOwned;
      }
      return false;
    });

    // Check if cursor for recursive
    this.cursor =
      res.data.records.length < this.limit ? undefined : res.data.cursor;

    // This will continue to get records, to be used when filtering
    // while (this.cursor) {
    //   acc.push(...(await this.fetchRecords()));
    // }
    return acc;
  };

  _loadTask = new Task(this, {
    task: async ([], { signal }) => {
      const res = await this.fetchRecords();
      return res.map(record => record.value as HiveBook);
    },
    args: () => [this.did],
  });

  render() {
    return this._loadTask.render({
      pending: () => html`<p>Loading books...</p>`,

      complete: books => html`
        <ul data-limit=${this.limit} data-items=${books.length}>
          ${books.map(
            book =>
              html`<li>
                <img
                  src=${`${this.pds}/xrpc/com.atproto.sync.getBlob?did=${this.did}&cid=${book.cover.ref.$link}`}
                />
                <div>${book.title} ${book.stars}/10</div>
              </li>`,
          )}
        </ul>
      `,

      error: e => html`<p>Error: ${e}</p>`,
    });
  }
}

const resolveHandle = async (handle: string) => {
  if (!isHandle(handle)) {
    throw new Error('Not a valid handle');
  }

  return await handleResolver.resolve(handle);
};

async function resolvePDS(did: AtprotoDid) {
  if (!isAtprotoDid(did)) {
    throw new Error('Not an AtProto DID');
  }
  const doc = await didDocumentResolver.resolve(did);
  const pds = getPdsEndpoint(doc);
  return pds;
}
