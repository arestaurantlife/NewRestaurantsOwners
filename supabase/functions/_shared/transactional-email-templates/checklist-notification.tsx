import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Preview, Text, Link } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const Email = ({ name, email, consent }: { name?: string; email?: string; consent?: boolean }) => (
  <Html lang="en"><Head /><Preview>A visitor requested The Break-Even Checklist</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Inter, Arial, sans-serif' }}>
      <Container style={{ padding: '28px', maxWidth: '560px' }}>
        <Heading style={{ color: '#931f33', fontFamily: 'Georgia, serif' }}>New checklist signup</Heading>
        <Text>NewRestaurantsOwners.com</Text>
        <Text>First name: {name}</Text><Text>Email: {email}</Text>
        <Text>Launch-email consent: {consent ? 'Yes' : 'No'}</Text>
        <Link href="https://newrestaurantsowners.com/admin/checklist">View checklist signups</Link>
      </Container>
    </Body>
  </Html>
)
export const template = {
  component: Email,
  subject: 'New NRO break-even checklist signup',
  displayName: 'Checklist owner notification',
  to: 'support@newrestaurantsowners.com',
  previewData: { name: 'Restaurant Owner', email: 'owner@example.com', consent: true },
} satisfies TemplateEntry