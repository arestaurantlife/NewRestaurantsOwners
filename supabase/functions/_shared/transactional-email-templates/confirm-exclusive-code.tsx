/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE = 'https://newrestaurantsowners.com'
const text = { fontSize: '15px', lineHeight: '1.6', color: '#2b2b2b' }

const Email = ({ name, confirmUrl }: { name?: string; confirmUrl?: string }) => (
  <Html lang="en" dir="ltr"><Head /><Preview>Confirm your email address to receive your Exclusive Code</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Inter, Arial, sans-serif' }}>
      <Container style={{ padding: '28px', maxWidth: '560px' }}>
        <Heading style={{ color: '#722F37', fontFamily: 'Georgia, serif', fontSize: '26px' }}>Confirm your email address</Heading>
        <Text style={text}>{name ? `Hi ${name},` : 'Hi there,'}</Text>
        <Text style={text}>Someone asked for an Exclusive Code from NewRestaurantsOwners.com using this email address. If that was you, confirm your address and we will email your code right away.</Text>
        <Section style={{ textAlign: 'center', margin: '24px 0' }}>
          <Button href={confirmUrl} style={{ backgroundColor: '#722F37', color: '#ffffff', padding: '12px 24px', borderRadius: '6px', fontSize: '15px', textDecoration: 'none' }}>Confirm my email</Button>
        </Section>
        <Text style={{ ...text, fontSize: '13px', color: '#555555' }}>This link works for 7 days. If you did not ask for this, you can ignore this message: no code is created and you will not hear from us again.</Text>
        <Hr style={{ borderColor: '#e6e0d4', margin: '24px 0' }} />
        <Text style={{ fontSize: '12px', color: '#777777' }}>
          <Link href={`${SITE}/privacy`} style={{ color: '#722F37' }}>Privacy Policy</Link>
        </Text>
      </Container>
    </Body>
  </Html>
)
export const template = {
  component: Email,
  subject: 'Confirm your email to receive your NRO Exclusive Code',
  displayName: 'Exclusive Code email confirmation',
  previewData: { name: 'Restaurant Owner', confirmUrl: `${SITE}/confirm-code?token=example` },
} satisfies TemplateEntry
