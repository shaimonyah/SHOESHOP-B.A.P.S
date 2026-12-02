import React from 'react';

export const money = (value) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number(value || 0));

export const getError = (error) => error?.response?.data?.message || error?.message || 'Something went wrong. Please try again.';

export const statuses = ['pending', 'confirmed', 'processing', 'shipped', 'ready_for_pickup', 'delivered', 'cancelled'];
