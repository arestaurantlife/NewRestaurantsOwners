/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE = 'https://newrestaurantsowners.com'
const text = { fontSize: '15px', lineHeight: '1.6', color: '#2b2b2b' }

const Email = ({ name, code }: { name?: string; code?: string }) => (
  <Html lang="en" dir="ltr"><Head /><Preview>Your Exclusive Code: 30% off your first month</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Inter, Arial, sans-serif' }}>
      <Container style={{ padding: '28px', maxWidth: '560px' }}>
        <Heading style={{ color: '#722F37', fontFamily: 'Georgia, serif', fontSize: '26px' }}>Your Exclusive Code</Heading>
        <Text style={text}>{name ? `Hi ${name},` : 'Hi there,'}</Text>
        <Text style={text}>Thank you for joining NewRestaurantsOwners.com. Here is your personal code for <strong>30% off your first month</strong> of the Starter or Professional plan:</Text>
        <Section style={{ textAlign: 'center', margin: '24px 0', padding: '18px', backgroundColor: '#FBF6EC', border: '1px solid #C9A227', borderRadius: '8px' }}>
          <Text style={{ margin: 0, fontSize: '12px', letterSpacing: '2px', color: '#722F37' }}>30% OFF NRO</Text>
          <Text style={{ margin: '6px 0 0', fontSize: '28px', fontWeight: 700, letterSpacing: '3px', color: '#2b2b2b', fontFamily: 'Menlo, Consolas, monospace' }}>{code}</Text>
        </Section>
        <Text style={text}><strong>How to use it</strong></Text>
        <Text style={text}>1. Create your account with this same email address.<br />2. Choose the Starter or Professional plan.<br />3. On the payment page, select “Add promotion code” and enter your code.</Text>
        <Section style={{ textAlign: 'center', margin: '24px 0' }}>
          <Button href={`${SITE}/#pricing`} style={{ backgroundColor: '#722F37', color: '#ffffff', padding: '12px 24px', borderRadius: '6px', fontSize: '15px', textDecoration: 'none' }}>Choose your plan</Button>
        </Section>
        <Text style={{ ...text, fontSize: '13px', color: '#555555' }}>Your code works once, for new subscribers, and only with the email address this message was sent to. The discount applies to your first month only. After that, your plan renews at the regular price: Starter $47 per month, Professional $97 per month.</Text>
        <Hr style={{ borderColor: '#e6e0d4', margin: '24px 0' }} />
        <Text style={{ fontSize: '12px', color: '#777777' }}>
          <Link href={`${SITE}/terms`} style={{ color: '#722F37' }}>Terms of Service</Link>{'  ·  '}
          <Link href={`${SITE}/refunds`} style={{ color: '#722F37' }}>Refund Policy</Link>{'  ·  '}
          <Link href={`${SITE}/privacy`} style={{ color: '#722F37' }}>Privacy Policy</Link>
        </Text>
      </Container>
    </Body>
  </Html>
)
export const template = {
  component: Email,
  subject: 'Your NRO Exclusive Code: 30% off your first month',
  displayName: 'Exclusive Code for the subscriber',
  previewData: { name: 'Restaurant Owner', code: 'NRO30-7KQ4MZPX' },
} satisfies TemplateEntry
