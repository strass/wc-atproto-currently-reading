import invariant from 'tiny-invariant';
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
  Did,
  type DidDocument,
  getLabelerEndpoint,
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

export class BookhiveTimeline extends LitElement {
  static collection = 'buzz.bookhive.book';
  static styles = css`
    :host {
      display: block;
      padding: 25px;
      color: var(--bookhive-timeline-text-color, #000);
    }
  `;

  @property({ type: String }) did = 'did:plc:fz3jhfpk2lhdh2mtiknp3e2d';

  @property({ type: String }) header = 'Hey there';

  @property({ type: Number }) limit = 5;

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
      // invariant(this.pds, "could not resolve pds")
      this.rpc = new XRPC({
        handler: new CredentialManager({ service: this.pds! }),
      });
    }
    const res = await this.listRecords(
      this.did,
      BookhiveTimeline.collection,
      this.cursor,
    );
    const acc = res.data.records;

    // Check if cursor for recursive
    this.cursor =
      res.data.records.length < this.limit ? undefined : res.data.cursor;
    while (this.cursor) {
      acc.push(...(await this.fetchRecords()));
    }
    return acc;
  };

  listRecords = (did: string, collection: string, cursor: string | undefined) =>
    this.rpc!.get('com.atproto.repo.listRecords', {
      params: {
        repo: did,
        collection: collection,
        limit: this.limit,
        cursor: cursor,
      },
    });

  _loadTask = new Task(this, {
    task: async ([productId], { signal }) => {
      const res = await this.fetchRecords();
      console.log(res);

      return res.map(record => record.value as { title: string });
    },

    args: () => [this.did],
  });
  render() {
    return this._loadTask.render({
      pending: () => html`<p>Loading product...</p>`,

      complete: books => html`
        <ul>
          ${books.map(book => html`<li>${book.title}</li>`)}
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

async function resolvePDS(did: Did<'web' | 'plc'>) {
  const doc = await didDocumentResolver.resolve(did);
  const pds = getPdsEndpoint(doc);
  return pds;
}
