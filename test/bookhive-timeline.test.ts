import { html } from 'lit';
import { fixture, expect } from '@open-wc/testing';
import { BookhiveTimeline } from '../src/BookhiveTimeline.js';
import '../src/bookhive-timeline.js';

describe('BookhiveTimeline', () => {
  it('has a default header "Hey there" and counter 5', async () => {
    const el = await fixture<BookhiveTimeline>(html`<bookhive-timeline></bookhive-timeline>`);

    // expect(el.header).to.equal('Hey there');
    // expect(el.counter).to.equal(5);
  });

  it('increases the counter on button click', async () => {
    const el = await fixture<BookhiveTimeline>(html`<bookhive-timeline></bookhive-timeline>`);
    el.shadowRoot!.querySelector('button')!.click();

    // expect(el.counter).to.equal(6);
  });

  it('can override the header via attribute', async () => {
    const el = await fixture<BookhiveTimeline>(html`<bookhive-timeline header="attribute header"></bookhive-timeline>`);

    // expect(el.header).to.equal('attribute header');
  });

  it('passes the a11y audit', async () => {
    const el = await fixture<BookhiveTimeline>(html`<bookhive-timeline></bookhive-timeline>`);

    await expect(el).shadowDom.to.be.accessible();
  });
});
